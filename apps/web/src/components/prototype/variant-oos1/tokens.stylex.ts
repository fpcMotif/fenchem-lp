import * as stylex from "@stylexjs/stylex";

export const color = stylex.defineConsts({
  ink: "#1a1a1a",
  bodyText: "#4d4d4d",
  muted: "#5d6470",
  navyDeep: "#0b2a5c",
  pageTint: "#f3f5fa",
  blueTint: "#e6ecf7",
  neutralTint: "#f6f6f6",
  chip: "#f3f4f6",
  chipHover: "#e5e7eb",
});

export const font = stylex.defineConsts({
  display:
    '"Inter Tight", "Helvetica Neue", Arial, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
  serifAccent:
    '"Instrument Serif", Georgia, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", serif',
  body: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
});

export const texture = stylex.defineConsts({
  grain: `url("data:image/svg+xml,%3Csvg xmlns=http://www.w3.org/2000/svg width=180 height=180%3E%3Cfilter id=n%3E%3CfeTurbulence type=fractalNoise baseFrequency=0.85 numOctaves=2 stitchTiles=stitch/%3E%3C/filter%3E%3Crect width=100%25 height=100%25 filter=url(%23n)/%3E%3C/svg%3E")`,
});

export const layout = stylex.defineConsts({
  headerHeight: "80px",
  subBarHeight: "64px",
  inset120: "min(120px, 8.333vw)",
  inset124: "min(124px, 8.611vw)",
  insetFluid: "8.333vw",
  insetFluid124: "8.611vw",
  insetFluid118: "8.194vw",
});

export const media = stylex.defineConsts({
  tablet: "@media (min-width: 768px) and (max-width: 1279.98px)",
});

export const ease = stylex.defineConsts({
  out: "cubic-bezier(0.22, 1, 0.36, 1)",
});

export const zIndex = stylex.defineConsts({
  subBar: 30,
  header: 40,
});

export const hairline = stylex.defineConsts({
  cobalt: "rgba(7, 67, 174, 0.12)",
  neutral: "#d0d0d0",
});

export const elevation = stylex.defineConsts({
  none: "none",
  hairlineBottom: "0 1px 0 0 rgba(7, 67, 174, 0.12)",
  subtle: "0 1px 2px rgba(7, 67, 174, 0.06)",
  tab: "0 1px 3px rgba(7, 67, 174, 0.1)",
  card: "0 1px 2px rgba(7, 67, 174, 0.04), 0 16px 40px -24px rgba(7, 67, 174, 0.18)",
  chipActive: "0 4px 12px -2px rgba(7, 67, 174, 0.28)",
  badge: "0 0 0 1px rgba(7, 67, 174, 0.12), 0 16px 40px -24px rgba(7, 67, 174, 0.24)",
  mapOverlay: "0 1px 2px rgba(7, 67, 174, 0.04), 0 18px 40px -18px rgba(7, 67, 174, 0.28)",
  pinLabel: "0 6px 16px -6px rgba(7, 67, 174, 0.28)",
  pinHead: "0 8px 16px -6px rgba(7, 67, 174, 0.42)",
  carouselCard: "0 24px 48px -24px rgba(7, 67, 174, 0.32)",
  avatarRing: "0 0 0 1.5px rgba(255, 255, 255, 0.6)",
});

export const shape = stylex.defineConsts({
  mapPin: "50% 50% 50% 0",
});
