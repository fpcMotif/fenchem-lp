export type Oos1PageKey = "home" | "about" | "products" | "insights" | "news" | "contact";
export type Oos1CssKey = Oos1PageKey | "dialog";

export const OOS1_CSS_MANIFEST_RAW = {
  json: "__OOS1_CSS_MANIFEST_JSON__",
};

let cachedOos1Manifest: Record<string, string> | null = null;

function readOos1Manifest(): Record<string, string> {
  if (cachedOos1Manifest) return cachedOos1Manifest;
  const raw = OOS1_CSS_MANIFEST_RAW.json;
  cachedOos1Manifest = raw.charCodeAt(0) === 123 ? (JSON.parse(raw) as Record<string, string>) : {};
  return cachedOos1Manifest;
}

export function getOos1PageCssHref(page: Oos1CssKey): string | undefined {
  return readOos1Manifest()[page];
}
