import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { StrictMode, Suspense, lazy } from "react";

import {
  DEFAULT_VARIANT,
  isVariantKey,
  type VariantKey,
} from "@/components/prototype/variant-keys";
import { Oos1SearchContext } from "@/lib/oos1-search";
import { getVariantCssHref, resolveOos1Page } from "@/lib/stylex-css-manifest";

const VariantS = lazy(() =>
  import("@/components/prototype/variant-s").then((m) => ({ default: m.VariantS })),
);

const VariantOOS1 = lazy(() =>
  import("@/components/prototype/variant-oos1").then((m) => ({ default: m.VariantOOS1 })),
);

const VariantRegistry = lazy(() =>
  import("@/components/prototype/variant-registry").then((m) => ({
    default: m.VariantRegistry,
  })),
);

const PrototypeSwitcher = import.meta.env.DEV
  ? lazy(() =>
      import("@/components/prototype/prototype-switcher").then((m) => ({
        default: m.PrototypeSwitcher,
      })),
    )
  : null;

/*
 * PROTOTYPE — every Fenchem landing variant renders on this route, switchable
 * via ?variant=<key> and the floating bottom bar / arrow keys.
 * A/B/C: original editorial prototypes. D/E/F/G: green-led brand-book versions.
 * All variants are declared once in components/prototype/variants.ts.
 * See GLOSSARY.md + docs/brand/fenchem-brand-book.md for the design contract.
 * The folded-in editorial landing page is preserved at the `landing-v1-editorial` tag.
 */

const PAGE_BANNER_PRELOADS: Record<string, string> = {
  home: "/prototype/official-site/hero-750.avif 750w, /prototype/official-site/hero-1440.avif 1440w",
  about:
    "/prototype/about/about-hero-campus-768.avif 768w, /prototype/about/about-hero-campus-1440.avif 1440w",
  products: "/products/products-banner-768.avif 768w, /products/products-banner-1440.avif 1440w",
  insights:
    "/products/figma/oos1-insights-banner-768.avif 768w, /products/figma/oos1-insights-banner-1440.avif 1440w",
  contact:
    "/prototype/about/campus-reception-banner-768.avif 768w, /prototype/about/campus-reception-banner-1440.avif 1440w",
  news: "/products/figma/oos1-news-banner-768.avif 768w, /products/figma/oos1-news-banner-1440.avif 1440w",
};

export const Route = createFileRoute("/")({
  validateSearch: (
    search: Record<string, string | undefined>,
  ): { variant: VariantKey; page?: string; compare?: "baseline" | "catalog" | "solutions" } => {
    const v = search.variant;
    return {
      variant: isVariantKey(v) ? v : DEFAULT_VARIANT,
      page: search.page,
      compare:
        search.compare === "baseline" ||
        search.compare === "catalog" ||
        search.compare === "solutions"
          ? search.compare
          : undefined,
    };
  },
  loaderDeps: ({ search: { variant, page } }) => ({ variant, page }),
  beforeLoad: async ({ search }) => {
    if (import.meta.env.SSR && !import.meta.env.DEV && search.variant === "oos1") {
      const [{ renderToString }, { VariantOOS1, preloadOos1View }] = await Promise.all([
        import("react-dom/server"),
        import("@/components/prototype/variant-oos1"),
      ]);
      await preloadOos1View(search.page);
      const slimOos1Html = renderToString(
        <StrictMode>
          <Oos1SearchContext.Provider value={{ page: search.page, compare: search.compare }}>
            <VariantOOS1 />
          </Oos1SearchContext.Provider>
        </StrictMode>,
      );
      return { slimOos1Html };
    }
    return { slimOos1Html: undefined as string | undefined };
  },
  head: ({ match }) => {
    const isInlined =
      !import.meta.env.DEV &&
      (match.search.variant === DEFAULT_VARIANT || match.search.variant === "oos1");
    const href = isInlined ? undefined : getVariantCssHref(match.search.variant);
    const links: Array<
      | { rel: "stylesheet"; href: string }
      | {
          rel: "preload";
          as: "image";
          type: "image/avif";
          imageSrcSet: string;
          imageSizes: string;
          fetchPriority: "high";
        }
    > = [];
    if (href) links.push({ rel: "stylesheet", href });
    if (match.search.variant === "oos1") {
      const imageSrcSet = PAGE_BANNER_PRELOADS[resolveOos1Page(match.search.page)];
      if (imageSrcSet) {
        links.push({
          rel: "preload",
          as: "image",
          type: "image/avif",
          imageSrcSet,
          imageSizes: "100vw",
          fetchPriority: "high",
        });
      }
    }
    return links.length > 0 ? { links } : {};
  },
  search: {
    middlewares: [stripSearchParams({ variant: DEFAULT_VARIANT })],
  },
  component: HomeComponent,
});

function SlimOos1Ssr() {
  const { slimOos1Html } = Route.useRouteContext();
  return <div id="oos1-root" dangerouslySetInnerHTML={{ __html: slimOos1Html ?? "" }} />;
}

function HomeComponent() {
  const { variant, page, compare } = Route.useSearch();
  if (import.meta.env.SSR && !import.meta.env.DEV && variant === "oos1") {
    return <SlimOos1Ssr />;
  }
  return (
    <>
      <Suspense fallback={null}>
        {variant === DEFAULT_VARIANT ? (
          <VariantS />
        ) : variant === "oos1" ? (
          <Oos1SearchContext.Provider value={{ page, compare }}>
            <VariantOOS1 />
          </Oos1SearchContext.Provider>
        ) : (
          <Oos1SearchContext.Provider value={{ page, compare }}>
            <VariantRegistry variant={variant} />
          </Oos1SearchContext.Provider>
        )}
      </Suspense>
      {PrototypeSwitcher ? (
        <Suspense fallback={null}>
          <PrototypeSwitcher current={variant} compare={compare} />
        </Suspense>
      ) : null}
    </>
  );
}
