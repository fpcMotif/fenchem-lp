import * as stylex from "@stylexjs/stylex";
import {
  Asset,
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
  useRouter,
  useRouterState,
  useTags,
} from "@tanstack/react-router";
import { lazy, Suspense, useState } from "react";

import { getOos1PreactEntry } from "@/lib/oos1-preact-entry";
import { PERF_DEBUG_SCRIPT } from "@/lib/perf-debug";
import {
  getInlineCss,
  getInlineFallbackHref,
  resolveInlineCssKey,
} from "@/lib/stylex-css-manifest";

import Header from "../components/header";

import appCss from "../index.css?url";

const STATIC_LANDING_SCRIPT = `(function(){function go(){var d=document,r=matchMedia("(prefers-reduced-motion: reduce)").matches,q=function(s,p){return(p||d).querySelector(s)};if(!r)d.documentElement.style.scrollBehavior="smooth";var b=q("[data-scroll-progress]");if(b){if(r)b.remove();else{var f=0,u=function(){f=0;var m=d.documentElement.scrollHeight-innerHeight;b.style.transform="scaleX("+(m>0?Math.min(1,Math.max(0,scrollY/m)):0)+")"},s=function(){if(!f)f=requestAnimationFrame(u)};u();addEventListener("scroll",s,{passive:true});addEventListener("resize",s,{passive:true})}}var rs=d.querySelectorAll("[data-reveal]"),i=0,el;if(r||typeof IntersectionObserver==="undefined"){for(;i<rs.length;i++){el=rs[i].style;el.opacity="1";el.transform="none";el.transitionDelay=""}}else{var g={};for(;i<rs.length;i++){var m=rs[i].getAttribute("data-reveal")||"-80px";(g[m]=g[m]||[]).push(rs[i])}for(var k in g)(function(els,margin){var o=new IntersectionObserver(function(es){for(var j=0;j<es.length;j++)if(es[j].isIntersecting){var t=es[j].target;t.style.opacity="1";t.style.transform="none";o.unobserve(t)}},{rootMargin:margin});for(var j=0;j<els.length;j++)o.observe(els[j])})(g[k],k)}var t=q("[data-menu-toggle]"),p=q("[data-menu-panel]");if(t&&p){var o=false,gr=q("[data-menu-grid]",p),inEl=q("[data-menu-inner]",p),oi=q("[data-menu-open-icon]",t),ci=q("[data-menu-close-icon]",t);if(r){if(gr)gr.style.transition="none";if(inEl)inEl.style.transition="none"}var set=function(v){o=v;t.setAttribute("aria-expanded",String(v));t.setAttribute("aria-label",v?"Close menu":"Open menu");if(oi){oi.hidden=v;oi.style.display=v?"none":"inline-flex"}if(ci){ci.hidden=!v;ci.style.display=v?"inline-flex":"none"}p.inert=!v;p.setAttribute("aria-hidden",String(!v));if(gr)gr.style.gridTemplateRows=v?"1fr":"0fr";if(inEl)inEl.style.opacity=v?"1":"0"};t.addEventListener("click",function(){set(!o)});p.addEventListener("click",function(e){if(e.target&&e.target.closest&&e.target.closest("a"))set(false)});addEventListener("keydown",function(e){if(o&&e.key==="Escape")set(false)})}}if(document.readyState==="loading")addEventListener("DOMContentLoaded",go);else go()})();`;

// Dev-only: the static import shipped the devtools event glue in the
// production bundle; a DEV-gated lazy import lets the whole package drop out.
const TanStackRouterDevtools = import.meta.env.DEV
  ? lazy(() =>
      import("@tanstack/react-router-devtools").then((m) => ({
        default: m.TanStackRouterDevtools,
      })),
    )
  : null;

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1",
      },
      {
        title: "Fenchem — Rooted in Nature, Refined by Science",
      },
    ],
    links: [
      {
        rel: "icon",
        type: "image/svg+xml",
        href: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Crect width='16' height='16' rx='3' fill='%230743AE'/%3E%3C/svg%3E",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
      // Dev-only: @stylexswc/unplugin's dev middleware serves the collected
      // atomic rules at this URL. In production the rules are spliced into
      // index.css at the `@stylex;` marker instead (useCssPlaceholder).
      ...(import.meta.env.DEV
        ? [
            {
              rel: "stylesheet",
              href: "/stylex.css",
            },
          ]
        : []),
    ],
  }),

  component: RootDocument,
});

const rootStyles = stylex.create({
  shell: {
    display: "grid",
    height: "100svh",
    gridTemplateRows: "auto 1fr",
  },
});

function InlinedHeadContent({ staticOnly }: { staticOnly: boolean }) {
  const tags = useTags();
  const router = useRouter();
  const nonce = router.options.ssr?.nonce;
  return (
    <>
      {tags
        .filter((tag) => {
          if (tag.tag === "link" && tag.attrs?.rel === "stylesheet" && tag.attrs?.href === appCss) {
            return false;
          }
          if (
            staticOnly &&
            (tag.tag === "script" || (tag.tag === "link" && tag.attrs?.rel === "modulepreload"))
          ) {
            return false;
          }
          return true;
        })
        .map((tag) => (
          <Asset {...tag} key={`tsr-meta-${JSON.stringify(tag)}`} nonce={nonce} />
        ))}
    </>
  );
}

function CriticalStyle({ cssKey }: { cssKey: string }) {
  const [initial] = useState<{ html: { __html: string }; key: string } | null>(() => {
    const serverCss = getInlineCss(cssKey);
    if (serverCss !== undefined) return { html: { __html: serverCss }, key: cssKey };
    if (typeof document !== "undefined") {
      const existing = document.querySelector(`style[data-critical-css="${cssKey}"]`);
      if (existing) return { html: { __html: existing.textContent ?? "" }, key: cssKey };
    }
    return null;
  });
  if (initial) {
    return (
      <style
        data-critical-css={initial.key}
        suppressHydrationWarning
        dangerouslySetInnerHTML={initial.html}
      />
    );
  }
  const fallbackHref = getInlineFallbackHref(cssKey);
  return fallbackHref ? <link rel="stylesheet" href={fallbackHref} /> : null;
}

function StaticLandingScript() {
  const router = useRouter();
  if (router.isServer) {
    router.serverSsr?.takeInitialHydrationScriptTags();
  }
  return <script>{STATIC_LANDING_SCRIPT}</script>;
}

function SlimClientScripts() {
  const router = useRouter();
  const nonce = router.options.ssr?.nonce;
  if (router.isServer) {
    router.serverSsr?.takeInitialHydrationScriptTags();
  }
  const preactEntry = getOos1PreactEntry();
  if (preactEntry) return <script type="module" src={preactEntry} nonce={nonce} />;
  const scripts = router.ssr?.manifest?.routes["__root__"]?.scripts ?? [];
  return (
    <>
      {scripts.map((asset, i) => (
        <Asset
          tag="script"
          {...asset}
          attrs={{ ...asset.attrs, nonce }}
          key={`tsr-slim-script-${i}`}
        />
      ))}
    </>
  );
}

function RootDocument() {
  // The public landing page on "/" brings its own navigation; hide the app chrome there.
  const { pathname, variant, page } = useRouterState({
    select: (s) => ({
      pathname: s.location.pathname,
      variant: (s.location.search as { variant?: unknown }).variant,
      page: (s.location.search as { page?: unknown }).page,
    }),
  });
  const isStaticLanding =
    !import.meta.env.DEV && pathname === "/" && (variant === undefined || variant === "s");
  const isSlimOos1 = !import.meta.env.DEV && pathname === "/" && variant === "oos1";
  const inlineCssKey = resolveInlineCssKey(pathname, variant, page);
  const appShell = (
    <html lang="en" className="dark">
      <head>
        {inlineCssKey !== null ? (
          <>
            <InlinedHeadContent staticOnly={isStaticLanding || isSlimOos1} />
            <CriticalStyle cssKey={inlineCssKey} />
          </>
        ) : (
          <HeadContent />
        )}
        {import.meta.env.DEV ? <script>{PERF_DEBUG_SCRIPT}</script> : null}
      </head>
      <body>
        {pathname === "/" ? (
          <Outlet />
        ) : (
          <div {...stylex.props(rootStyles.shell)}>
            <Header />
            <Outlet />
          </div>
        )}
        {pathname === "/" || TanStackRouterDevtools === null ? null : (
          <Suspense fallback={null}>
            <TanStackRouterDevtools position="bottom-left" />
          </Suspense>
        )}
        {isStaticLanding ? (
          <StaticLandingScript />
        ) : isSlimOos1 ? (
          <SlimClientScripts />
        ) : (
          <Scripts />
        )}
      </body>
    </html>
  );
  return appShell;
}
