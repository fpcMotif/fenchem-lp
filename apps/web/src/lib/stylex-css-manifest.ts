type StylexCssManifest = {
  variants: Record<string, string>;
  routes: Record<string, string>;
};

export const STYLEX_CSS_MANIFEST_RAW = {
  json: "__STYLEX_CSS_MANIFEST_JSON__",
};

let cachedManifest: StylexCssManifest | null = null;

function readManifest(): StylexCssManifest {
  if (cachedManifest) return cachedManifest;
  const raw = STYLEX_CSS_MANIFEST_RAW.json;
  cachedManifest =
    raw.charCodeAt(0) === 123
      ? (JSON.parse(raw) as StylexCssManifest)
      : { variants: {}, routes: {} };
  return cachedManifest;
}

export function getVariantCssHref(variant: string): string | undefined {
  return readManifest().variants[variant];
}

export function getRouteCssHref(route: string): string | undefined {
  return readManifest().routes[route];
}
