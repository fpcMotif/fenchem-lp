import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { Suspense, lazy } from "react";

import {
  DEFAULT_VARIANT,
  isVariantKey,
  type VariantKey,
} from "@/components/prototype/variant-keys";
import { getVariantCssHref } from "@/lib/stylex-css-manifest";

const VariantS = lazy(() =>
  import("@/components/prototype/variant-s").then((m) => ({ default: m.VariantS })),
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
  loaderDeps: ({ search: { variant } }) => ({ variant }),
  head: ({ match }) => {
    const href = getVariantCssHref(match.search.variant);
    return href ? { links: [{ rel: "stylesheet", href }] } : {};
  },
  search: {
    middlewares: [stripSearchParams({ variant: DEFAULT_VARIANT })],
  },
  component: HomeComponent,
});

function HomeComponent() {
  const { variant, compare } = Route.useSearch();
  return (
    <>
      <Suspense fallback={null}>
        {variant === DEFAULT_VARIANT ? <VariantS /> : <VariantRegistry variant={variant} />}
      </Suspense>
      {PrototypeSwitcher ? (
        <Suspense fallback={null}>
          <PrototypeSwitcher current={variant} compare={compare} />
        </Suspense>
      ) : null}
    </>
  );
}
