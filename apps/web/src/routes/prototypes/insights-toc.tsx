import { createFileRoute, notFound } from "@tanstack/react-router";
import { Suspense, lazy } from "react";

const LazyInsightsTocLab = import.meta.env.DEV
  ? lazy(async () => {
      const [
        { InsightsLab },
        { MarginVariant },
        { ContentsVariant },
        { LocatorVariant },
        { SpineVariant },
        { StepperVariant },
      ] = await Promise.all([
        import("@/components/prototype/insights-lab/harness"),
        import("@/components/prototype/insights-lab/toc/margin"),
        import("@/components/prototype/insights-lab/toc/contents"),
        import("@/components/prototype/insights-lab/toc/locator"),
        import("@/components/prototype/insights-lab/toc/spine"),
        import("@/components/prototype/insights-lab/toc/stepper"),
      ]);
      const variants = [
        { name: "Margin", Component: MarginVariant },
        { name: "Contents", Component: ContentsVariant },
        { name: "Locator", Component: LocatorVariant },
        { name: "Spine", Component: SpineVariant },
        { name: "Stepper", Component: StepperVariant },
      ];
      return {
        default: function InsightsTocLabView(props: {
          initial: number;
          count: number;
          onParamsChange: (params: { v?: number; n?: number }) => void;
        }) {
          return <InsightsLab variants={variants} {...props} />;
        },
      };
    })
  : null;

const positiveInt = (value: unknown) => {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : undefined;
};

export const Route = createFileRoute("/prototypes/insights-toc")({
  validateSearch: (search: { v?: unknown; n?: unknown }): { v?: number; n?: number } => ({
    v: positiveInt(search.v),
    n: positiveInt(search.n),
  }),
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  component: InsightsTocLabRoute,
});

function InsightsTocLabRoute() {
  const { v = 1, n = 3 } = Route.useSearch();
  const navigate = Route.useNavigate();
  if (!LazyInsightsTocLab) return null;
  return (
    <Suspense fallback={null}>
      <LazyInsightsTocLab
        initial={v - 1}
        count={n}
        onParamsChange={(params) =>
          navigate({
            search: (previous) => ({ ...previous, ...params }),
            replace: true,
            resetScroll: false,
          })
        }
      />
    </Suspense>
  );
}
