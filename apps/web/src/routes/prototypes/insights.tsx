import { createFileRoute, notFound } from "@tanstack/react-router";
import { Suspense, lazy } from "react";

const LazyInsightsLab = import.meta.env.DEV
  ? lazy(async () => {
      const [
        { InsightsLab },
        { LedgerVariant },
        { ExcerptVariant },
        { ShelfVariant },
        { TabsVariant },
        { DrawerVariant },
      ] = await Promise.all([
        import("@/components/prototype/insights-lab/harness"),
        import("@/components/prototype/insights-lab/variants/ledger"),
        import("@/components/prototype/insights-lab/variants/excerpt"),
        import("@/components/prototype/insights-lab/variants/shelf"),
        import("@/components/prototype/insights-lab/variants/tabs"),
        import("@/components/prototype/insights-lab/variants/drawer"),
      ]);
      const variants = [
        { name: "Ledger", Component: LedgerVariant },
        { name: "Excerpt", Component: ExcerptVariant },
        { name: "Shelf", Component: ShelfVariant },
        { name: "Tabs", Component: TabsVariant },
        { name: "Drawer", Component: DrawerVariant },
      ];
      return {
        default: function InsightsLabView(props: {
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

export const Route = createFileRoute("/prototypes/insights")({
  validateSearch: (search: { v?: unknown; n?: unknown }): { v?: number; n?: number } => ({
    v: positiveInt(search.v),
    n: positiveInt(search.n),
  }),
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  component: InsightsLabRoute,
});

function InsightsLabRoute() {
  const { v = 1, n = 3 } = Route.useSearch();
  const navigate = Route.useNavigate();
  if (!LazyInsightsLab) return null;
  return (
    <Suspense fallback={null}>
      <LazyInsightsLab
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
