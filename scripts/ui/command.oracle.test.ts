/*
This oracle owns how `measureEach` runs a batch for `shot`, `snap`, and
`diff`: which jobs are measured when, what it prints as each one finishes,
and how the batch settles. It owns `command.ts#measureEach`.

```ts
measureEach(jobs, name, measure, report, onFailed)
// → at most 4 measures in flight; 4 whenever at least 4 jobs are left
// → each job measured once, started in list order
// → each report as soon as its measure finishes, then "  progress  k of n done"
// → after a failure, the rest of the batch still runs, then it throws "f of n could not be measured (…)"
// → true when some report is red and nothing failed, false when none is
```

When `diff`'s `onFailed` cannot write `result.json`, does the batch still
finish? A failure must not settle the batch early: the jobs still in flight
render into a browser and a dev server that the caller shuts down as soon as
`measureEach` settles, and nobody learns which targets were cut off.

Three parts decide what is printed when. The slots are the four measures in
flight. The queue is the jobs not yet started, taken in list order whenever a
slot frees. The tally counts finished jobs, failed names, and whether any
report was red.

The slots law: for every batch and every order in which measures finish, at
most four jobs are in flight, and four are whenever at least four are left
("measures at most four jobs at once", command.test.ts; "run four jobs at a
time", commit 7d3caaf). The queue law: each job is measured exactly once, and
jobs start in list order. The prompt report law: each finished measure is
reported at once, before slower jobs end, then one progress line whose count
is the tally ("reports a job as soon as it finishes, before slower jobs end";
"print each result with a progress count as soon as it finishes"). The
failure law: a failed measure prints `<name>  CANNOT MEASURE` with the first
line of its error and calls `onFailed` with that line; every other job still
runs; and only after the last job does the batch throw `f of n could not be
measured (names); the rest are reported above` ("finishes the batch after a
failed job, then throws"; "the rest of the batch still runs"). Decision by
Martin Fan (GitHub fpcMotif), 2026-12-04: an `onFailed` that throws counts as
that same failure, and the batch still finishes every job. The red law: a
batch with no failure resolves to whether some report returned true ("returns
red when any report is red").

The model replays the slots, the queue, and the tally over the plan's finish
order and predicts, after each finish, the started jobs, the jobs in flight,
the lines printed, the callbacks made, and whether the batch has settled.
Histories vary up to nine jobs, each green, red, or failing with an `Error`
or a plain string, with or without an `onFailed` that throws, and the order
in which in-flight measures finish.
The driver holds each measure on a deferred promise, settles them in the
plan's order, and records everything after the event loop drains, so no
wall clock decides a result.

Limits: `name` and `report` are assumed not to throw; what a throwing
`report` should count as is not decided. The order of the names in the final
error is not decided, so the check compares them as a set. Rejections other
than an `Error` or a string are not generated.
*/
import { differs, oracleProperty, pass, type Observation } from "@tanstack/oracles";
import fc from "fast-check";

import { measureEach } from "./command";

const SLOTS = 4;
const MAX_JOBS = 9;

type Outcome = "green" | "red" | "fail";
type Job = { outcome: Outcome; asString: boolean; onFailedThrows: boolean };
type History = { jobs: Job[]; withOnFailed: boolean; picks: number[] };
type Plan = { jobs: Job[]; withOnFailed: boolean; order: number[] };

type Snapshot = { started: number[]; inFlight: number; lines: string[]; settled: boolean };
type Result = { kind: "resolved"; value: boolean } | { kind: "rejected"; message: string };
type Expected = { snapshots: Snapshot[]; result: Result };

const nameOf = (job: number) => `job-${job}`;
const errorOf = (job: number) => `goto ${nameOf(job)} timed out\nCall log: waiting for load`;

// Legality: a pick chooses which in-flight job finishes next. The jobs that may be in
// flight are the first `finished + SLOTS` of the list, less those already finished.
function resolve({ jobs, withOnFailed, picks }: History): Plan {
  const finished = new Set<number>();
  const order: number[] = [];
  for (let step = 0; step < jobs.length; step++) {
    const open = jobs
      .map((_, index) => index)
      .filter((index) => index < step + SLOTS && !finished.has(index));
    const job = open[(picks[step] ?? 0) % open.length] as number;
    finished.add(job);
    order.push(job);
  }
  return { jobs, withOnFailed, order };
}

// The model: the queue hands out jobs in list order to free slots; each finish prints its
// report or its failure, then the tally's progress line; the batch settles after the last.
function expectedBatch({ jobs, withOnFailed, order }: Plan): Expected {
  const total = jobs.length;
  let queue = Math.min(SLOTS, total);
  const started = Array.from({ length: queue }, (_, index) => index);
  const failed: number[] = [];
  let red = false;
  const snapshots: Snapshot[] = [
    { started: [...started], inFlight: queue, lines: [], settled: total === 0 },
  ];
  for (const [step, job] of order.entries()) {
    const lines: string[] = [];
    const outcome = (jobs[job] as Job).outcome;
    if (outcome === "fail") {
      const reason = errorOf(job).split("\n")[0] as string;
      failed.push(job);
      lines.push(`${nameOf(job)}  CANNOT MEASURE\n  error     ${reason}`);
      if (withOnFailed) lines.push(`onFailed ${nameOf(job)}: ${reason}`);
    } else {
      lines.push(`report ${nameOf(job)}`);
      red ||= outcome === "red";
    }
    lines.push(`  progress  ${step + 1} of ${total} done\n`);
    if (queue < total) started.push(queue++);
    snapshots.push({
      started: [...started],
      inFlight: started.length - (step + 1),
      lines,
      settled: step === total - 1,
    });
  }
  const result: Result = failed.length
    ? {
        kind: "rejected",
        message: `${failed.length} of ${total} could not be measured (${failed.map(nameOf).join(", ")}); the rest are reported above`,
      }
    : { kind: "resolved", value: red };
  return { snapshots, result };
}

const jobArbitrary = fc.record({
  outcome: fc.constantFrom<Outcome>("green", "red", "fail"),
  asString: fc.boolean(),
  onFailedThrows: fc.boolean(),
});

const histories = {
  arbitrary: fc.record({
    jobs: fc.array(jobArbitrary, { maxLength: MAX_JOBS }),
    withOnFailed: fc.boolean(),
    picks: fc.array(fc.nat({ max: SLOTS - 1 }), { minLength: MAX_JOBS, maxLength: MAX_JOBS }),
  }),
  runs: 150,
  fixedSeeds: [20261204],
  states: [
    "empty batch",
    "queue waiting",
    "finish out of order",
    "green batch",
    "red batch",
    "failure mid batch",
    "two failures",
    "string rejection",
    "onFailed throws",
  ],
  constructed: [
    {
      name: "no jobs",
      enters: ["empty batch"],
      build: (): History => ({ jobs: [], withOnFailed: false, picks: Array(MAX_JOBS).fill(0) }),
    },
    {
      name: "five green jobs finishing in list order",
      enters: ["queue waiting", "green batch"],
      build: (): History => ({
        jobs: Array.from({ length: 5 }, () => ({
          outcome: "green",
          asString: false,
          onFailedThrows: false,
        })),
        withOnFailed: false,
        picks: Array(MAX_JOBS).fill(0),
      }),
    },
    {
      name: "the fourth job finishes first and is red",
      enters: ["queue waiting", "finish out of order", "red batch"],
      build: (): History => ({
        jobs: Array.from({ length: 6 }, (_, index) => ({
          outcome: index === 3 ? "red" : "green",
          asString: false,
          onFailedThrows: false,
        })),
        withOnFailed: false,
        picks: [3, 0, 0, 0, 0, 0, 0, 0, 0],
      }),
    },
    {
      name: "two jobs fail while others are in flight",
      enters: [
        "queue waiting",
        "finish out of order",
        "failure mid batch",
        "two failures",
        "string rejection",
      ],
      build: (): History => ({
        jobs: Array.from({ length: 6 }, (_, index) => ({
          outcome: index === 0 || index === 2 ? "fail" : "green",
          asString: index === 2,
          onFailedThrows: false,
        })),
        withOnFailed: true,
        picks: [2, 0, 0, 0, 0, 0, 0, 0, 0],
      }),
    },
    {
      name: "onFailed throws for the first job to finish",
      enters: ["queue waiting", "failure mid batch", "onFailed throws"],
      build: (): History => ({
        jobs: Array.from({ length: 6 }, (_, index) => ({
          outcome: index === 0 ? "fail" : "green",
          asString: false,
          onFailedThrows: index === 0,
        })),
        withOnFailed: true,
        picks: Array(MAX_JOBS).fill(0),
      }),
    },
  ],
};

const reached = (plan: Plan) => {
  const { jobs, withOnFailed, order } = plan;
  const failures = order.filter((job) => (jobs[job] as Job).outcome === "fail");
  const states: string[] = [];
  if (jobs.length === 0) states.push("empty batch");
  if (jobs.length > SLOTS) states.push("queue waiting");
  if (order.some((job, step) => job !== step)) states.push("finish out of order");
  if (jobs.length > 0 && failures.length === 0)
    states.push(jobs.some((job) => job.outcome === "red") ? "red batch" : "green batch");
  if (failures.length > 0 && order.indexOf(failures[0] as number) < jobs.length - 1)
    states.push("failure mid batch");
  if (failures.length >= 2) states.push("two failures");
  if (failures.some((job) => (jobs[job] as Job).asString)) states.push("string rejection");
  if (withOnFailed && failures.some((job) => (jobs[job] as Job).onFailedThrows))
    states.push("onFailed throws");
  return states;
};

const drain = () => new Promise<void>((done) => setTimeout(done, 0));

// The driver holds every measure on a deferred promise and settles them in the plan's
// order. It records console output, report and onFailed calls, and the batch's outcome.
async function driver(plan: Plan, observe: (checkpoint: string, value: unknown) => void) {
  const held = new Map<
    number,
    { resolve: (red: boolean) => void; reject: (error: unknown) => void }
  >();
  const started: number[] = [];
  const finished = new Set<number>();
  let lines: string[] = [];
  let result: Result | undefined;
  const log = console.log;
  console.log = (...args: unknown[]) => lines.push(args.map(String).join(" "));
  const snapshot = (): Snapshot => {
    const taken = lines;
    lines = [];
    return {
      started: [...started],
      inFlight: started.filter((job) => !finished.has(job)).length,
      lines: taken,
      settled: result !== undefined,
    };
  };
  try {
    const run = measureEach(
      plan.jobs.map((_, index) => index),
      nameOf,
      (job) =>
        new Promise<boolean>((resolveJob, rejectJob) => {
          started.push(job);
          held.set(job, { resolve: resolveJob, reject: rejectJob });
        }),
      (job, red) => {
        lines.push(`report ${nameOf(job)}`);
        return red;
      },
      plan.withOnFailed
        ? (job, reason) => {
            lines.push(`onFailed ${nameOf(job)}: ${reason}`);
            if ((plan.jobs[job] as Job).onFailedThrows)
              throw new Error(`ENOSPC: ${nameOf(job)} result.json`);
          }
        : undefined,
    );
    void run.then(
      (value) => (result = { kind: "resolved", value }),
      (error: unknown) => (result = { kind: "rejected", message: (error as Error).message }),
    );
    await drain();
    observe("snapshot", snapshot());
    for (const job of plan.order) {
      const hold = held.get(job);
      if (!hold || finished.has(job)) {
        observe("snapshot", { ...snapshot(), missing: job });
        break;
      }
      finished.add(job);
      const { outcome, asString } = plan.jobs[job] as Job;
      if (outcome === "fail") hold.reject(asString ? errorOf(job) : new Error(errorOf(job)));
      else hold.resolve(outcome === "red");
      await drain();
      observe("snapshot", snapshot());
    }
    await drain();
    observe("result", result ?? { kind: "pending" });
  } finally {
    console.log = log;
  }
}

const snapshotsOf = (observations: ReadonlyArray<Observation>) =>
  observations
    .filter((observation) => observation.checkpoint === "snapshot")
    .map((observation) => observation.value as Snapshot & { missing?: number });

const resultOf = (observations: ReadonlyArray<Observation>) =>
  observations.find((observation) => observation.checkpoint === "result")?.value as
    | Result
    | { kind: "pending" }
    | undefined;

const isFailureLine = (line: string) =>
  line.includes("CANNOT MEASURE") || line.startsWith("onFailed ");

// The names in the final error, sorted: their order is not decided.
const namesSorted = (result: Result | { kind: "pending" } | undefined) => {
  if (result?.kind !== "rejected") return result;
  const match = /^(.*\()(.*)(\); the rest are reported above)$/s.exec(result.message);
  if (!match) return result;
  return {
    ...result,
    message: `${match[1]}${(match[2] as string).split(", ").sort().join(", ")}${match[3]}`,
  };
};

const replaceSnapshot =
  (step: number, corrupt: (snapshot: Snapshot) => Snapshot) =>
  (trace: ReadonlyArray<Observation>) => {
    let seen = -1;
    return trace.map((observation) =>
      observation.checkpoint === "snapshot" && ++seen === step
        ? { ...observation, value: corrupt(observation.value as Snapshot) }
        : observation,
    );
  };

const shared = { histories, resolve, model: expectedBatch, reached, driver } as const;

oracleProperty({
  ...shared,
  id: "measure-each-slots",
  owns: ["scripts/ui/command.ts#measureEach"],
  law: {
    statement:
      "For every batch and every finish order, at most four measures are in flight, and four are whenever at least four jobs are left.",
    authority:
      "command.test.ts 'measures at most four jobs at once'; commit 7d3caaf 'run four jobs at a time'.",
    limits: "name and report are assumed not to throw.",
  },
  check: (_plan, observations, expected) =>
    differs(
      "snapshot",
      "slots",
      snapshotsOf(observations).map((snapshot) => snapshot.inFlight),
      expected.snapshots.map((snapshot) => snapshot.inFlight),
    ) ?? pass,
  calibrations: [
    {
      name: "a fifth measure in flight",
      law: "slots",
      history: { constructed: "five green jobs finishing in list order" },
      corrupt: replaceSnapshot(0, (snapshot) => ({ ...snapshot, inFlight: 5 })),
    },
  ],
});

oracleProperty({
  ...shared,
  id: "measure-each-queue",
  owns: ["scripts/ui/command.ts#measureEach"],
  law: {
    statement:
      "For every batch and every finish order, each job is measured exactly once, and jobs start in list order.",
    authority:
      "commit 7d3caaf 'the rest of the batch still runs'; decision by Martin Fan (GitHub fpcMotif), 2026-12-04: jobs start in list order.",
    limits: "name and report are assumed not to throw.",
  },
  check: (_plan, observations, expected) =>
    differs(
      "snapshot",
      "queue",
      snapshotsOf(observations).map(({ started, missing }) => ({ started, missing })),
      expected.snapshots.map(({ started }) => ({ started, missing: undefined })),
    ) ?? pass,
  calibrations: [
    {
      name: "the fifth job started before the fourth",
      law: "queue",
      history: { constructed: "five green jobs finishing in list order" },
      corrupt: replaceSnapshot(1, (snapshot) => ({ ...snapshot, started: [0, 1, 2, 4, 3] })),
    },
  ],
});

oracleProperty({
  ...shared,
  id: "measure-each-prompt-report",
  owns: ["scripts/ui/command.ts#measureEach"],
  law: {
    statement:
      "For every batch and every finish order, each finished measure is reported at once, before slower jobs end, followed by one progress line whose count is the number of finished jobs.",
    authority:
      "command.test.ts 'reports a job as soon as it finishes, before slower jobs end'; commit 7d3caaf 'print each result with a progress count as soon as it finishes'.",
    limits: "name and report are assumed not to throw.",
  },
  check: (_plan, observations, expected) =>
    differs(
      "snapshot",
      "prompt report",
      snapshotsOf(observations).map((snapshot) =>
        snapshot.lines.filter((line) => !isFailureLine(line)),
      ),
      expected.snapshots.map((snapshot) => snapshot.lines.filter((line) => !isFailureLine(line))),
    ) ?? pass,
  calibrations: [
    {
      name: "a report held until a slower job ends",
      law: "prompt report",
      history: { constructed: "the fourth job finishes first and is red" },
      corrupt: replaceSnapshot(1, (snapshot) => ({ ...snapshot, lines: [] })),
    },
  ],
});

oracleProperty({
  ...shared,
  id: "measure-each-failure",
  owns: ["scripts/ui/command.ts#measureEach"],
  law: {
    statement:
      "For every batch with failing measures, each failure prints CANNOT MEASURE with the first line of its error and calls onFailed with that line; every other job still runs; and only after the last job does the batch throw 'f of n could not be measured (names); the rest are reported above'. An onFailed that throws counts as that same failure.",
    authority:
      "command.test.ts 'finishes the batch after a failed job, then throws'; commit 7d3caaf 'the rest of the batch still runs; the run exits 2'. Decision by Martin Fan (GitHub fpcMotif), 2026-12-04: an onFailed that throws counts as that failure, and the batch still finishes every job.",
    limits:
      "The order of the names in the error is not decided, so they are compared as a set. A throwing report or name is not generated.",
  },
  check: (_plan, observations, expected) =>
    differs(
      "snapshot",
      "failure",
      snapshotsOf(observations).map((snapshot) => ({
        lines: snapshot.lines.filter(isFailureLine),
        settled: snapshot.settled,
      })),
      expected.snapshots.map((snapshot) => ({
        lines: snapshot.lines.filter(isFailureLine),
        settled: snapshot.settled,
      })),
    ) ??
    (expected.result.kind === "rejected"
      ? differs(
          "result",
          "failure",
          namesSorted(resultOf(observations)),
          namesSorted(expected.result),
        )
      : undefined) ??
    pass,
  calibrations: [
    {
      name: "the batch settles at the first failure",
      law: "failure",
      history: { constructed: "two jobs fail while others are in flight" },
      corrupt: replaceSnapshot(1, (snapshot) => ({ ...snapshot, settled: true })),
    },
    {
      name: "a failure left out of the count",
      law: "failure",
      history: { constructed: "two jobs fail while others are in flight" },
      corrupt: (trace) =>
        trace.map((observation) =>
          observation.checkpoint === "result"
            ? {
                ...observation,
                value: {
                  kind: "rejected",
                  message: "1 of 6 could not be measured (job-0); the rest are reported above",
                },
              }
            : observation,
        ),
    },
  ],
});

oracleProperty({
  ...shared,
  id: "measure-each-red",
  owns: ["scripts/ui/command.ts#measureEach"],
  law: {
    statement:
      "For every batch with no failure, measureEach resolves to true exactly when some report returned true.",
    authority: "command.test.ts 'returns red when any report is red'.",
    limits: "name and report are assumed not to throw.",
  },
  check: (_plan, observations, expected) =>
    (expected.result.kind === "resolved"
      ? differs("result", "red", resultOf(observations), expected.result)
      : undefined) ?? pass,
  calibrations: [
    {
      name: "a red batch reported green",
      law: "red",
      history: { constructed: "the fourth job finishes first and is red" },
      corrupt: (trace) =>
        trace.map((observation) =>
          observation.checkpoint === "result"
            ? { ...observation, value: { kind: "resolved", value: false } }
            : observation,
        ),
    },
  ],
});
