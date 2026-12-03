export const OOS1_PREACT_ENTRY_RAW = {
  src: "__OOS1_PREACT_ENTRY__",
};

export function getOos1PreactEntry(): string | undefined {
  const src = OOS1_PREACT_ENTRY_RAW.src;
  return src.charCodeAt(0) === 47 ? src : undefined;
}
