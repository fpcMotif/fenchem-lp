import { createFileRoute, notFound } from "@tanstack/react-router";
import { Suspense, lazy } from "react";

const LazySolutionsLab = import.meta.env.DEV
  ? lazy(() =>
      import("@/components/prototype/solutions-lab/harness").then((m) => ({
        default: m.SolutionsLab,
      })),
    )
  : null;

export const Route = createFileRoute("/prototypes/solutions")({
  validateSearch: (search: { v?: unknown }): { v?: number } => {
    const v = Number(search.v);
    return { v: Number.isInteger(v) && v > 0 ? v : undefined };
  },
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  component: SolutionsLabRoute,
});

function SolutionsLabRoute() {
  const { v = 1 } = Route.useSearch();
  if (!LazySolutionsLab) return null;
  return (
    <Suspense fallback={null}>
      <LazySolutionsLab initial={v - 1} />
    </Suspense>
  );
}
