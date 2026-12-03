import { createFileRoute, notFound } from "@tanstack/react-router";
import { Suspense, lazy, useCallback } from "react";

const VALID_STATE_IDS = new Set([
  "collapsed-cover-start",
  "collapsed-cover-end",
  "collapsed-no-cover",
  "collapsed-minimal",
  "expanded-cover-start",
  "expanded-cover-end",
  "expanded-with-note",
  "expanded-no-cover",
  "expanded-minimal",
]);

const LazyInsightsArticleStatePage = import.meta.env.DEV
  ? lazy(() =>
      import("./-insights-article-page").then((module) => ({
        default: module.InsightsArticleStatePage,
      })),
    )
  : null;

export const Route = createFileRoute("/states/insights-article")({
  validateSearch: (search: { __state?: unknown }): { __state?: string } => {
    const raw = typeof search.__state === "string" ? search.__state : undefined;
    return raw && VALID_STATE_IDS.has(raw) ? { __state: raw } : {};
  },
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  component: InsightsArticleStateRoute,
});

function InsightsArticleStateRoute() {
  const { __state } = Route.useSearch();
  const navigate = Route.useNavigate();
  const onSelectState = useCallback(
    (nextId: string | undefined) => {
      void navigate({
        search: nextId ? { __state: nextId } : {},
        replace: false,
        resetScroll: false,
      });
    },
    [navigate],
  );
  if (!LazyInsightsArticleStatePage) return null;
  return (
    <Suspense fallback={null}>
      <LazyInsightsArticleStatePage stateId={__state} onSelectState={onSelectState} />
    </Suspense>
  );
}
