import { StrictMode, startTransition } from "react";
import { hydrateRoot } from "react-dom/client";

import { Oos1SearchContext, readWindowOos1Search } from "./lib/oos1-search";

const OOS1_VIEW_PRELOADERS: Record<string, () => Promise<unknown>> = {
  about: () => import("./components/prototype/variant-oos1/about-view"),
  products: () => import("./components/prototype/variant-oos1/products-view"),
  produces: () => import("./components/prototype/variant-oos1/products-view"),
  insights: () => import("./components/prototype/variant-oos1/insights-view"),
  insight: () => import("./components/prototype/variant-oos1/insights-view"),
  news: () => import("./components/prototype/variant-oos1/news-view"),
  contact: () => import("./components/prototype/variant-oos1/contact-view"),
};

function preloadActiveOos1View(page: string | undefined) {
  const loader = page ? OOS1_VIEW_PRELOADERS[page] : undefined;
  return loader ? loader() : import("./components/prototype/variant-oos1/home-view");
}

async function hydrateOos1(root: HTMLElement) {
  const search = readWindowOos1Search();
  const [shell] = await Promise.all([
    import("./components/prototype/variant-oos1"),
    preloadActiveOos1View(search.page),
  ]);
  await shell.preloadOos1View(search.page);
  const { VariantOOS1 } = shell;
  startTransition(() => {
    hydrateRoot(
      root,
      <StrictMode>
        <Oos1SearchContext.Provider value={search}>
          <VariantOOS1 />
        </Oos1SearchContext.Provider>
      </StrictMode>,
    );
  });
}

const oos1Root = document.getElementById("oos1-root");
if (oos1Root) {
  void hydrateOos1(oos1Root);
} else {
  void import("@tanstack/react-start/client").then(({ StartClient }) => {
    startTransition(() => {
      hydrateRoot(
        document,
        <StrictMode>
          <StartClient />
        </StrictMode>,
      );
    });
  });
}
