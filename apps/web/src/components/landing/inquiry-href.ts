export const sectionIds = ["industries", "quality", "global-supply", "contact"] as const;

export type SectionId = (typeof sectionIds)[number];
export type SectionAnchor = `#${SectionId}`;

export const COMPANY_EMAIL = "sales@fenchem.com";

export function toAnchor(section: SectionId): SectionAnchor {
  return `#${section}`;
}

export function isSectionId(value: string): value is SectionId {
  const normalized = value.trim().replace(/^#+/, "").toLowerCase();
  return sectionIds.includes(normalized as SectionId);
}

export function resolveSectionAnchor(
  value: unknown,
  fallback: SectionId = "contact",
): SectionAnchor {
  if (typeof value !== "string") {
    return toAnchor(fallback);
  }
  const normalized = value.trim().replace(/^#+/, "").toLowerCase();
  return isSectionId(normalized) ? toAnchor(normalized) : toAnchor(fallback);
}

export function createInquiryHref(source: unknown = "contact"): string {
  const anchor = resolveSectionAnchor(source);
  const section = anchor.slice(1) as SectionId;
  const subjectBySection: Record<SectionId, string> = {
    industries: "Fenchem ingredient portfolio inquiry",
    quality: "Fenchem quality documentation request",
    "global-supply": "Fenchem global supply inquiry",
    contact: "Fenchem partnership inquiry",
  };
  const subject = encodeURIComponent(subjectBySection[section]);
  const body = encodeURIComponent("Please send specifications, lead times, and documentation.");
  return `mailto:${COMPANY_EMAIL}?subject=${subject}&body=${body}`;
}
