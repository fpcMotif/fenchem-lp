/*
This oracle owns the layout that `balancedColumns(room, lengths)` returns for
a group of CJK paragraphs that share one width: the width in em, and how many
full-width characters each paragraph sets per line. It owns
`balanced-columns.ts#balancedColumns`.

```ts
balancedColumns(44, [74.3, 114.8, 81]) // → { width: 44, columns: [44, 44, 44] }
balancedColumns(21, [74.3, 114.8, 81]) // → { width: 21, columns: [21, 20, 21] }: one paragraph loosened
balancedColumns(31, [91.3]) // → { width: 26, columns: [26] }, not the wider { width: 28, columns: [26] }
balancedColumns(30, [80, 5]) // → undefined: no width leaves the short paragraph half a line
```

Why does room 31 give a narrower block than it could? A layout may loosen a
paragraph's letter spacing so that fewer characters fill the same width, and
at width 28 a 26-character line would end `91.3` em of text on a 13.3-em last
line. But a layout at normal spacing wins over any loosened one, however much
wider, and width 26 sets normal spacing.

Three parts decide the layout. The last line of a paragraph of `length` em at
`perLine` characters is what remains after its full lines, a whole line when
nothing remains. The advance is `width / perLine`, the em each character takes
with its letter spacing. The window is the widths from three quarters of the
room up to the room.

The valid layout law: for every room and every list of paragraph lengths, a
returned layout has a whole width in the window and one count per paragraph;
each paragraph's advance is between 1 and 1.08; and each paragraph's last line
is at least half of `perLine` and leaves at least 2 em of room, since "Kinsoku
can push a character to the next line, so leave room for two" (the source
comment). A broken layout leaves a stranded last line, or wraps a pushed
character onto a new line.

The preferred layout law: for every room and lengths, the result is the widest
valid layout at advance 1 when there is one, else the widest valid layout,
with each paragraph at the most characters per line that stay valid at that
width; and `undefined` only when no valid layout exists. The doc comment
promises the "widest shared width ... at which every paragraph's last line is
at least half full", and the test "loosens one paragraph's spacing to keep a
shared width" loosens only the paragraph that needs it. Decision by Martin Fan
(GitHub fpcMotif), 2026-12-04: normal spacing first, then the widest width.
A caller sees a broken law as a block that is narrower than it must be, or a
paragraph spaced looser than its neighbours for no reason.

The no-throw law: for every whole room from 0 and lengths from 0 em, the call
returns.

The model lists every width in the window and every count per paragraph,
keeps the valid layouts, and ranks them; it shares no loop with production.
The last line comes from `length % perLine`, not the line count. Histories
vary the room from 0 to 60 and up to four paragraphs from 0 to 240 em in tenths,
and constructed histories reach normal spacing, loosening, a narrowed width,
the passed-over wider loosening, no layout, a paragraph that exactly fills its
lines, and no paragraphs. The driver records the returned layout, `null` for
`undefined`, or the error. The check compares the whole layout.

Limits: rooms are whole numbers, as `useBalancedColumns` floors them; a
fractional or negative room is not checked. When one paragraph has no valid
count, every paragraph in the group loses its layout, and whether the others
should keep theirs is not decided. `useBalancedColumns`, its measuring, and the
letter spacing it applies are not owned.
*/
import { differs, oracleProperty, pass, violation, type Observation } from "@tanstack/oracles";
import fc from "fast-check";

import { balancedColumns } from "./balanced-columns";

type History = { room: number; lengths: number[] };
type Layout = { width: number; columns: number[] };

const MIN_LAST_LINE_SHARE = 0.5;
const KINSOKU_ROOM = 2;
const WINDOW_SHARE = 0.75;
const MAX_ADVANCE = 1.08;

// The last line: what remains after the full lines, a whole line when nothing remains.
const lastLine = (length: number, perLine: number) => length % perLine || perLine;

const endsWell = (length: number, perLine: number) =>
  lastLine(length, perLine) >= perLine * MIN_LAST_LINE_SHARE &&
  perLine - lastLine(length, perLine) >= KINSOKU_ROOM;

const advanceAllowed = (width: number, perLine: number) =>
  perLine <= width && width / perLine <= MAX_ADVANCE;

const windowOf = (room: number) => {
  const widths: number[] = [];
  for (let width = room; width >= room * WINDOW_SHARE; width--) widths.push(width);
  return widths;
};

// Every count per line that a paragraph may use at a width, most characters first.
const validCounts = (width: number, length: number) => {
  const counts: number[] = [];
  for (let perLine = width; perLine >= 1; perLine--) {
    if (advanceAllowed(width, perLine) && endsWell(length, perLine)) counts.push(perLine);
  }
  return counts;
};

type Expected = { layout: Layout | null; widestLoosened: number | null };

// The ranked layouts: normal spacing first, then the widest; each paragraph at its most characters.
function expectedLayout({ room, lengths }: History): Expected {
  const valid = windowOf(room).flatMap((width) => {
    const options = lengths.map((length) => validCounts(width, length));
    if (options.some((counts) => counts.length === 0)) return [];
    const columns = options.map((counts) => counts[0] as number);
    return [{ width, columns, normal: columns.every((perLine) => perLine === width) }];
  });
  const ranked = [...valid].sort(
    (a, b) => Number(b.normal) - Number(a.normal) || b.width - a.width,
  );
  const best = ranked[0];
  const loosened = valid.filter((layout) => !layout.normal).map((layout) => layout.width);
  return {
    layout: best ? { width: best.width, columns: best.columns } : null,
    widestLoosened: loosened.length ? Math.max(...loosened) : null,
  };
}

// Lengths are em in tenths, as measured text widths are; each value maps back to its tenths.
const lengthArbitrary = fc.integer({ min: 0, max: 2400 }).map(
  (tenths) => tenths / 10,
  (value) => {
    const tenths = typeof value === "number" ? Math.round(value * 10) : Number.NaN;
    if (tenths / 10 !== value || tenths < 0 || tenths > 2400) throw new Error("not a length");
    return tenths;
  },
);

const histories = {
  arbitrary: fc.record({
    room: fc.integer({ min: 0, max: 60 }),
    lengths: fc.array(lengthArbitrary, { maxLength: 4 }),
  }),
  runs: 200,
  fixedSeeds: [20261204],
  states: [
    "normal spacing",
    "loosened spacing",
    "narrowed width",
    "loosening passed over",
    "no layout",
    "full last line",
    "no paragraphs",
  ],
  constructed: [
    {
      name: "every paragraph ends well at the room",
      enters: ["normal spacing"],
      build: (): History => ({ room: 44, lengths: [74.3, 114.8, 81] }),
    },
    {
      name: "one paragraph loosened to share the room",
      enters: ["loosened spacing"],
      build: (): History => ({ room: 21, lengths: [74.3, 114.8, 81] }),
    },
    {
      name: "a narrower width at normal spacing",
      enters: ["normal spacing", "narrowed width"],
      build: (): History => ({ room: 43, lengths: [131] }),
    },
    {
      name: "a wider loosened layout passed over",
      enters: ["normal spacing", "narrowed width", "loosening passed over"],
      build: (): History => ({ room: 31, lengths: [91.3] }),
    },
    {
      name: "no width leaves room for a kinsoku push",
      enters: ["no layout"],
      build: (): History => ({ room: 3, lengths: [2.5] }),
    },
    {
      name: "a paragraph that exactly fills its lines at the room",
      enters: ["full last line", "narrowed width"],
      build: (): History => ({ room: 20, lengths: [40] }),
    },
    {
      name: "no paragraphs",
      enters: ["no paragraphs", "normal spacing"],
      build: (): History => ({ room: 30, lengths: [] }),
    },
  ],
};

const reached = (plan: History, _trace: ReadonlyArray<Observation>, expected: Expected) => {
  const states: string[] = [];
  const { layout, widestLoosened } = expected;
  if (plan.lengths.length === 0) states.push("no paragraphs");
  if (plan.lengths.some((length) => plan.room > 0 && length > 0 && length % plan.room === 0))
    states.push("full last line");
  if (!layout) return [...states, "no layout"];
  const normal = layout.columns.every((perLine) => perLine === layout.width);
  states.push(normal ? "normal spacing" : "loosened spacing");
  if (layout.width < plan.room) states.push("narrowed width");
  if (normal && widestLoosened !== null && widestLoosened > layout.width)
    states.push("loosening passed over");
  return states;
};

// The driver calls production once and records its layout, `null` for `undefined`, or its error.
const driver = (plan: History, observe: (checkpoint: string, value: unknown) => void) => {
  try {
    const layout = balancedColumns(plan.room, plan.lengths);
    observe("result", layout ? { width: layout.width, columns: [...layout.columns] } : null);
  } catch (error) {
    observe("error", error instanceof Error ? error : new Error(String(error)));
  }
};

const resultOf = (observations: ReadonlyArray<Observation>) =>
  observations.find((observation) => observation.checkpoint === "result")?.value as
    | Layout
    | null
    | undefined;

const shared = {
  histories,
  model: expectedLayout,
  reached,
  driver,
} as const;

const replaceResult =
  (corrupt: (layout: Layout) => Layout | null) => (trace: ReadonlyArray<Observation>) =>
    trace.map((observation) =>
      observation.checkpoint === "result" && observation.value
        ? { ...observation, value: corrupt(observation.value as Layout) }
        : observation,
    );

oracleProperty({
  ...shared,
  id: "balanced-columns-valid-layout",
  owns: ["src/components/prototype/variant-oos1/balanced-columns.ts#balancedColumns"],
  law: {
    statement:
      "For every room and lengths, a returned layout has a whole width from three quarters of the room to the room and one count per paragraph; each paragraph's advance (width / count) is from 1 to 1.08; and each paragraph's last line is at least half of its count and leaves at least 2 em.",
    authority:
      "balanced-columns.ts: the doc comment ('every paragraph's last line is at least half full'), the kinsoku comment ('leave room for two'), MIN_WIDTH_SHARE and MAX_ADVANCE.",
    limits: "Whole rooms only. A layout's rank is the preferred layout law's.",
  },
  check: (plan, observations) => {
    const layout = resultOf(observations);
    if (!layout) return pass;
    const law = "valid layout";
    const { width, columns } = layout;
    if (!Number.isInteger(width) || width > plan.room || width < plan.room * WINDOW_SHARE)
      return violation("result", `width ${width} is outside the window of room ${plan.room}`, law);
    if (columns.length !== plan.lengths.length)
      return violation(
        "result",
        `${columns.length} counts for ${plan.lengths.length} paragraphs`,
        law,
      );
    for (const [index, perLine] of columns.entries()) {
      const length = plan.lengths[index] as number;
      if (!Number.isInteger(perLine) || !advanceAllowed(width, perLine))
        return violation(
          "result",
          `paragraph ${index} sets ${perLine} per line at width ${width}`,
          law,
        );
      if (!endsWell(length, perLine))
        return violation(
          "result",
          `paragraph ${index} of ${length} em ends on a ${lastLine(length, perLine)}-em last line at ${perLine} per line`,
          law,
        );
    }
    return pass;
  },
  calibrations: [
    {
      name: "a count wider than the width",
      law: "valid layout",
      difference: "per line at width",
      history: { constructed: "one paragraph loosened to share the room" },
      corrupt: replaceResult(({ width, columns }) => ({
        width,
        columns: columns.map(() => width + 1),
      })),
    },
    {
      name: "a stranded last line",
      law: "valid layout",
      difference: "last line",
      history: { constructed: "a narrower width at normal spacing" },
      corrupt: replaceResult(() => ({ width: 43, columns: [43] })),
    },
  ],
});

oracleProperty({
  ...shared,
  id: "balanced-columns-preferred-layout",
  owns: ["src/components/prototype/variant-oos1/balanced-columns.ts#balancedColumns"],
  law: {
    statement:
      "For every room and lengths, the result is the widest valid layout at advance 1 when one exists, else the widest valid layout, with each paragraph at the most characters per line that stay valid at that width; it is undefined only when no valid layout exists.",
    authority:
      "balanced-columns.ts doc comment ('Widest shared width'); balanced-columns.test.ts 'loosens one paragraph's spacing to keep a shared width'. Decision by Martin Fan (GitHub fpcMotif), 2026-12-04: normal spacing first, then the widest width.",
    limits:
      "Whole rooms only. When one paragraph has no valid count, every paragraph loses its layout; whether the others should keep one is not decided.",
  },
  check: (_plan, observations, expected) =>
    differs("result", "preferred layout", resultOf(observations), expected.layout) ?? pass,
  calibrations: [
    {
      name: "the wider loosened layout",
      law: "preferred layout",
      history: { constructed: "a wider loosened layout passed over" },
      corrupt: replaceResult(() => ({ width: 28, columns: [26] })),
    },
    {
      name: "no layout where one exists",
      law: "preferred layout",
      history: { constructed: "one paragraph loosened to share the room" },
      corrupt: replaceResult(() => null),
    },
  ],
});

oracleProperty({
  ...shared,
  id: "balanced-columns-no-throw",
  owns: ["src/components/prototype/variant-oos1/balanced-columns.ts#balancedColumns"],
  law: {
    statement: "For every whole room from 0 and lengths from 0 em, balancedColumns returns.",
    authority: "balanced-columns.ts: the signature returns a layout or undefined.",
    limits: "Fractional, negative, and non-finite inputs are not checked.",
  },
  check: (_plan, observations) => {
    const error = observations.find((observation) => observation.checkpoint === "error");
    return error
      ? violation("error", `balancedColumns threw: ${String(error.value)}`, "no throw")
      : pass;
  },
  calibrations: [
    {
      name: "a thrown error",
      law: "no throw",
      history: { constructed: "no paragraphs" },
      corrupt: (trace) => [...trace, { checkpoint: "error", value: new Error("planted") }],
    },
  ],
});
