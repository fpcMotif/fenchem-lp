import { VARIANTS, type VariantKey } from "./variants";

export function VariantRegistry({ variant }: { variant: VariantKey }) {
  const Active = VARIANTS.find((v) => v.key === variant)?.Component;
  return Active ? <Active /> : null;
}
