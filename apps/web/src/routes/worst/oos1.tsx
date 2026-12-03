import { createFileRoute, notFound } from "@tanstack/react-router";
import { Suspense, lazy } from "react";

const PAGES = ["home", "about", "products", "insights"] as const;
type Page = (typeof PAGES)[number];

const DATASETS = ["demo", "worst", "empty", "one", "many"] as const;
type Dataset = (typeof DATASETS)[number];

const ARTICLE_COUNTS = [1, 2, 3, 4] as const;
type ArticleCount = (typeof ARTICLE_COUNTS)[number];

const LazyWorstOOS1Page = import.meta.env.DEV
  ? lazy(() => import("./-oos1-page").then((module) => ({ default: module.WorstOOS1Page })))
  : null;

export const Route = createFileRoute("/worst/oos1")({
  validateSearch: (search: {
    data?: unknown;
    page?: unknown;
    fixed?: unknown;
    articles?: unknown;
  }): { data?: Dataset; page?: Page; fixed?: boolean; articles?: ArticleCount } => ({
    data: DATASETS.find((dataset) => dataset === search.data),
    page: PAGES.find((page) => page === search.page),
    fixed: search.fixed === 1 || search.fixed === "1" || search.fixed === true ? true : undefined,
    articles: ARTICLE_COUNTS.find((count) => String(count) === String(search.articles)),
  }),
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  component: WorstOOS1,
});

function WorstOOS1() {
  const { data, fixed, articles } = Route.useSearch();
  if (!LazyWorstOOS1Page) return null;
  return (
    <Suspense fallback={null}>
      <LazyWorstOOS1Page data={data} fixed={fixed} articles={articles} />
    </Suspense>
  );
}
