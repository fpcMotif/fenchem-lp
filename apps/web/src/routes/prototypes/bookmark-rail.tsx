import { createFileRoute, notFound } from "@tanstack/react-router";
import { Suspense, lazy } from "react";

const LazyBookmarkRailLab = import.meta.env.DEV
  ? lazy(async () => {
      const [{ BookmarkRailLab }, { CenteredVariant, EdgeVariant, GutterVariant, LooseVariant }] =
        await Promise.all([
          import("@/components/prototype/bookmark-rail-lab/harness"),
          import("@/components/prototype/bookmark-rail-lab/variants"),
        ]);
      const variants = [
        { name: "Centered", Component: CenteredVariant },
        { name: "Edge", Component: EdgeVariant },
        { name: "Gutter", Component: GutterVariant },
        { name: "Loose", Component: LooseVariant },
      ];
      return {
        default: function BookmarkRailLabView(props: {
          initial: number;
          onVariantChange: (next: number) => void;
        }) {
          return <BookmarkRailLab variants={variants} {...props} />;
        },
      };
    })
  : null;

const positiveInt = (value: unknown) => {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : undefined;
};

export const Route = createFileRoute("/prototypes/bookmark-rail")({
  validateSearch: (search: { v?: unknown }): { v?: number } => ({ v: positiveInt(search.v) }),
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  component: BookmarkRailLabRoute,
});

function BookmarkRailLabRoute() {
  const { v = 1 } = Route.useSearch();
  const navigate = Route.useNavigate();
  if (!LazyBookmarkRailLab) return null;
  return (
    <Suspense fallback={null}>
      <LazyBookmarkRailLab
        initial={v - 1}
        onVariantChange={(next) =>
          navigate({
            search: (previous) => ({ ...previous, v: next }),
            replace: true,
            resetScroll: false,
          })
        }
      />
    </Suspense>
  );
}
