type StylexCssManifest = {
  variants: Record<string, string>;
  routes: Record<string, string>;
  oos1Pages: Record<string, string>;
};

export type Oos1PageKey = "home" | "about" | "products" | "insights" | "news" | "contact";
export type Oos1CssKey = Oos1PageKey | "dialog";

export const STYLEX_CSS_MANIFEST_RAW = {
  json: "__STYLEX_CSS_MANIFEST_JSON__",
};

export const STYLEX_INLINE_CSS_RAW = {
  json: "__STYLEX_INLINE_CSS_JSON__",
};

let cachedManifest: StylexCssManifest | null = null;
let cachedInlineCss: Record<string, string> | null = null;

function readManifest(): StylexCssManifest {
  if (cachedManifest) return cachedManifest;
  const raw = STYLEX_CSS_MANIFEST_RAW.json;
  cachedManifest =
    raw.charCodeAt(0) === 123
      ? (JSON.parse(raw) as StylexCssManifest)
      : { variants: {}, routes: {}, oos1Pages: {} };
  return cachedManifest;
}

function readInlineCss(): Record<string, string> {
  if (cachedInlineCss) return cachedInlineCss;
  const raw = STYLEX_INLINE_CSS_RAW.json;
  cachedInlineCss = raw.charCodeAt(0) === 123 ? (JSON.parse(raw) as Record<string, string>) : {};
  return cachedInlineCss;
}

export function resolveOos1Page(page: unknown): Oos1PageKey {
  if (page === "about" || page === "home") return page;
  if (page === "products" || page === "produces") return "products";
  if (page === "insights" || page === "insight") return "insights";
  if (page === "news") return "news";
  if (page === "contact") return "contact";
  return "home";
}

export function resolveInlineCssKey(
  pathname: string,
  variant: unknown,
  page: unknown,
): string | null {
  if (import.meta.env.DEV || pathname !== "/") return null;
  if (variant === undefined || variant === "s") return "s";
  if (variant === "oos1") return `oos1:${resolveOos1Page(page)}`;
  return null;
}

export function getInlineCss(key: string): string | undefined {
  return import.meta.env.SSR ? readInlineCss()[key] : undefined;
}

export function getVariantCssHref(variant: string): string | undefined {
  return readManifest().variants[variant];
}

export function getRouteCssHref(route: string): string | undefined {
  return readManifest().routes[route];
}

export function getOos1PageCssHref(page: Oos1CssKey): string | undefined {
  return readManifest().oos1Pages[page];
}

export function getInlineFallbackHref(key: string): string | undefined {
  if (key === "s") return getVariantCssHref("s");
  if (key.startsWith("oos1:")) {
    return getOos1PageCssHref(key.slice(5) as Oos1PageKey);
  }
  return undefined;
}
