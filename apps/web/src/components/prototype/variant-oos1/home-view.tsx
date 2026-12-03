import { breakpoints, colors } from "@fenchem-lp/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { StyleXStyles } from "@stylexjs/stylex";
import { Globe, Lightbulb, Plus, Shield, Users, type LucideIcon } from "lucide-react";
import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type ReactNode,
} from "react";

import { HeroGradeFilter } from "@/components/prototype/hero-grade";
import { useReducedMotion } from "@/components/prototype/use-reduced-motion";

import { Flow } from "../shared/flow";
import { LiquidImage } from "../shared/liquid-image";
import { NewsAccordion } from "../shared/news-accordion";
import { ProductSummary } from "../shared/product-summary";
import { useInView } from "../shared/use-in-view";
import { useBalancedColumns } from "./balanced-columns";
import { ContactCta } from "./contact-cta";
import {
  ABOUT,
  GLOBAL_INTRO,
  HERO,
  IMAGES,
  NEWS,
  NEWS_TITLE,
  OFFICE_COLUMNS,
  OFFICE_MAP_PINS,
  PRODUCTS,
  PRODUCTS_INTRO,
  STATS,
  STRENGTHS,
  STRENGTHS_INTRO,
  type StrengthIcon,
  type StrengthTone,
} from "./content";
import { HERO_BLOB_TWIST } from "./hero-blob-twist";
import { RiseReveal } from "./rise-reveal";
import { color, ease, layout, media } from "./tokens.stylex";

const DISPLAY_FONT =
  '"Inter Tight", "Helvetica Neue", Arial, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
const PANEL_ALT = "#e8e8e8";
const FOOTER_BLUE = "#294f92";
const HERO_OVERLAY = "#0743a9";
const DESKTOP = breakpoints.xl;
const HOVER_MOTION =
  "@media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
const INSET_132 = "min(132px, 9.167vw)";
const HAN_SCRIPT = /\p{Script=Han}/u;

const ABOUT_CHARS = ABOUT.lines.join("").length;
const ABOUT_MAX_COLUMNS = 46;
const ABOUT_INK_SEGMENTS = (() => {
  let inked = 0;
  return ABOUT.lines.flatMap((line) =>
    line.split(/(?<=[，。、])/).map((text) => {
      const start = inked / ABOUT_CHARS;
      inked += text.length;
      return { text, range: [start, inked / ABOUT_CHARS] as [number, number] };
    }),
  );
})();

const CLIP_FROM = { top: 17, side: 22, bottom: 13, radius: 44 };
const CLIP_TO = { top: 0, side: 0, bottom: 0, radius: 0 };
const lerp = (from: number, to: number, t: number) => from + (to - from) * t;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const revealProgress = (progress: number) => 1 - (1 - clamp01(progress)) ** 3;

const QUADRANT_QUERY = "(min-width: 768px) and (prefers-reduced-motion: no-preference)";
const QUADRANT_DIRECTIONS = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;
const RING_RADIUS = 62;
const RING_LENGTH = Math.round(2 * Math.PI * RING_RADIUS);

const subscribeQuadrants = (onChange: () => void) => {
  const mediaQuery = window.matchMedia(QUADRANT_QUERY);
  mediaQuery.addEventListener("change", onChange);
  return () => mediaQuery.removeEventListener("change", onChange);
};

function useQuadrantMotion() {
  return useSyncExternalStore(
    subscribeQuadrants,
    () => window.matchMedia(QUADRANT_QUERY).matches,
    () => false,
  );
}

const RISE_STAGGER = 0.06;
const RISE_MAX_STEPS = 3;
const riseDelay = (index: number) => Math.min(index, RISE_MAX_STEPS) * RISE_STAGGER;

const LINE_RISE_EASE = "cubic-bezier(0.2, 0.7, 0, 1)";
const MAP_PIN_STAGGER_MS = 40;
const MAP_SWEEP_MS = 1200;
const MAP_SWEEP_EASE = "cubic-bezier(0.33, 1, 0.68, 1)";
const [HEADLINE_OPENING, HEADLINE_CLOSING] = HERO.headline;
const [OPENING_BEFORE, OPENING_AFTER] = HEADLINE_OPENING.split(HERO.accent);
const CLOSING_TEXT = HEADLINE_CLOSING.replace(/[.。]$/, "");
const CLOSING_BREAK = CLOSING_TEXT.lastIndexOf(" ");
const CLOSING_LEAD = CLOSING_TEXT.slice(0, Math.max(CLOSING_BREAK, 0));
const CLOSING_WORD = CLOSING_TEXT.slice(CLOSING_BREAK + 1);
const CLOSING_CRACKS = /^[A-Za-z]+$/.test(CLOSING_WORD);

const BLOB_SCROLL_END = 0.6;
const BLOB_SCROLL_REDUCED = 0.3;

const revealZoom = stylex.keyframes({
  "0%": { scale: "1.14" },
  "100%": { scale: "1" },
});

const pinPulse = stylex.keyframes({
  "0%": { scale: "0.2", opacity: 0.85 },
  "100%": { scale: "2.4", opacity: 0 },
});

const mapSweep = stylex.keyframes({
  "0%": { maskPosition: "100% 0%" },
  "100%": { maskPosition: "0% 0%" },
});

const mapSlideIn = stylex.keyframes({
  "0%": { translate: "-120px 0px" },
  "100%": { translate: "0px 0px" },
});

const slideFromLeft = stylex.keyframes({
  "0%": { opacity: 0, translate: "-80px 0px" },
  "100%": { opacity: 1, translate: "0px 0px" },
});

const introAfter = (ms: number) => `calc(var(--oo-intro, 0ms) + ${ms}ms)`;

const lineRise = stylex.keyframes({
  "0%": { translate: "0px 100%", clipPath: "inset(-0.4em -0.4em 100% -0.4em)" },
  "100%": { translate: "0px 0px", clipPath: "inset(-0.4em -0.4em -0.4em -0.4em)" },
});

const CRACK_GAP = "0.035em 0em";

const crackOpen = stylex.keyframes({
  "0%": { translate: "0em 0em" },
  "100%": { translate: CRACK_GAP },
});

const dotBounce = stylex.keyframes({
  "0%": { translate: "0em -1.6em", scale: "1 1", opacity: 0 },
  "6%": { opacity: 1 },
  "10%": { translate: "0em -1.5em" },
  "20%": { translate: "0em -1.2em" },
  "30%": { translate: "0em -0.7em" },
  "40%": { translate: "0em 0em", scale: "1.35 0.7" },
  "46%": { translate: "0em -0.2em", scale: "0.92 1.1" },
  "58%": { translate: "0em -0.55em", scale: "1 1" },
  "67%": { translate: "0em -0.4em" },
  "76%": { translate: "0em 0em", scale: "1.18 0.86" },
  "81%": { translate: "0em -0.08em", scale: "1 1" },
  "87%": { translate: "0em -0.15em" },
  "95%": { translate: "0em 0em", scale: "1.06 0.95" },
  "100%": { translate: "0em 0em", scale: "1 1", opacity: 1 },
});

const fadeIn = stylex.keyframes({
  "0%": { opacity: 0 },
  "100%": { opacity: 1 },
});

const DIGIT_CELLS = Array.from({ length: 20 }, (_, index) => index % 10);
const DIGIT_STAGGER = 0.09;
const STAT_STAGGER = 0.2;

const STRENGTH_ICONS: Record<StrengthIcon, LucideIcon> = {
  globe: Globe,
  shield: Shield,
  bulb: Lightbulb,
  users: Users,
};

const PATTERN_TILE = {
  x: 3,
  width: 65.5,
  height: 65,
  cells: [
    [0, 0],
    [32.75, 32.5],
  ],
} as const;

const styles = stylex.create({
  contents: {
    display: "contents",
  },
  anchor: {
    scrollMarginTop: layout.headerHeight,
  },
  shell: {
    width: "100%",
    marginInline: "auto",
    boxSizing: "border-box",
  },
  inset120: {
    paddingInline: { default: 16, [media.tablet]: 40, [DESKTOP]: layout.insetFluid },
  },
  inset124: {
    paddingInline: { default: 16, [media.tablet]: 40, [DESKTOP]: layout.insetFluid124 },
  },
  inset132: {
    paddingInline: { default: 16, [media.tablet]: 40, [DESKTOP]: INSET_132 },
  },
  sectionTitle: {
    margin: 0,
    fontSize: { default: 26, [media.tablet]: 32, [DESKTOP]: 40 },
    fontWeight: 700,
    lineHeight: 1.2,
    color: color.ink,
    textWrap: "balance",
  },
  sectionLead: {
    margin: 0,
    fontSize: { default: 16, [DESKTOP]: 18 },
    lineHeight: 1.6,
    color: color.bodyText,
    textAlign: "center",
    textWrap: "pretty",
  },
  mutedText: {
    margin: 0,
    fontSize: 16,
    lineHeight: 1.2,
    color: color.bodyText,
    textWrap: "pretty",
  },
  button: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    boxSizing: "border-box",
    fontSize: 16,
    fontWeight: 400,
    lineHeight: 1.2,
    textDecoration: "none",
    borderWidth: 0,
    cursor: "pointer",
    transform: {
      default: null,
      ":active": { default: null, [breakpoints.motionOk]: "scale(0.96)" },
    },
    transitionProperty: "background-color, color, transform",
    transitionDuration: "160ms",
    transitionTimingFunction: ease.out,
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    outlineColor: colors.brandBlue700,
    outlineOffset: 2,
  },
  buttonPrimary: {
    backgroundColor: { default: colors.brandBlue700, ":hover": colors.brandBlue800 },
    color: colors.paper,
  },
  buttonSecondary: {
    backgroundColor: { default: colors.paper, ":hover": color.blueTint },
    color: colors.brandBlue700,
  },
  buttonHero: { minWidth: 144, height: 48, paddingInline: 24 },
  buttonCompact: { minWidth: 96, height: 48, paddingInline: 24 },
  hero: {
    position: "relative",
    overflow: "hidden",
    height: { default: "auto", [DESKTOP]: 900 },
    backgroundColor: "#b9cdf0",
  },
  heroBackdrop: {
    position: "absolute",
    inset: 0,
    filter: "url(#fenchem-hero-grade)",
    animationName: { default: revealZoom, [breakpoints.motionReduce]: "none" },
    animationDuration: "2000ms",
    animationDelay: "var(--oo-intro, 0ms)",
    animationTimingFunction: ease.out,
    animationFillMode: "both",
  },
  heroParallax: {
    position: "absolute",
    inset: 0,
  },
  heroRise: {
    animationName: { default: lineRise, [breakpoints.motionReduce]: fadeIn },
    animationDuration: { default: "600ms", [breakpoints.motionReduce]: "300ms" },
    animationTimingFunction: LINE_RISE_EASE,
    animationFillMode: "both",
  },
  heroFade: {
    animationName: fadeIn,
    animationDuration: { default: "400ms", [breakpoints.motionReduce]: "300ms" },
    animationTimingFunction: ease.out,
    animationFillMode: "both",
  },
  heroPeriodSeat: {
    display: "inline-block",
    marginInlineStart: "0.04em",
    translate: CRACK_GAP,
    animationName: { default: crackOpen, [breakpoints.motionReduce]: "none" },
    animationDuration: "900ms",
    animationDelay: "calc(var(--oo-intro, 0ms) + 920ms)",
    animationTimingFunction: "cubic-bezier(0.2, 1.4, 0.4, 1)",
    animationFillMode: "both",
  },
  heroPeriod: {
    display: "block",
    width: "0.17em",
    height: "0.17em",
    borderRadius: "50%",
    backgroundColor: colors.brandBlue700,
    transformOrigin: "50% 100%",
    animationName: { default: dotBounce, [breakpoints.motionReduce]: fadeIn },
    animationDuration: { default: "1000ms", [breakpoints.motionReduce]: "400ms" },
    animationDelay: "calc(var(--oo-intro, 0ms) + 520ms)",
    animationTimingFunction: "linear",
    animationFillMode: "both",
  },
  enterDelay: (delay: string) => ({
    animationDelay: delay,
  }),
  heroLayer: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
  },
  heroImage: {
    objectFit: "cover",
    filter: "contrast(0.8) saturate(1.27)",
  },
  heroTintColor: {
    backgroundColor: HERO_OVERLAY,
    opacity: 0.7,
    mixBlendMode: "color",
  },
  heroTintScreen: {
    backgroundColor: "rgba(7, 67, 169, 0.7)",
    opacity: 0.7,
    mixBlendMode: "screen",
  },
  heroContent: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    gap: 40,
    paddingTop: { default: 176, [DESKTOP]: 320 },
    paddingBottom: { default: 120, [DESKTOP]: 0 },
  },
  heroCopy: {
    display: "flex",
    flexDirection: "column",
    gap: { default: 18, [DESKTOP]: 26 },
  },
  heroTitle: {
    display: "flex",
    flexDirection: "column",
    gap: { default: 18, [DESKTOP]: 30 },
    margin: 0,
    color: color.ink,
  },
  heroHeadline: {
    display: "block",
    fontFamily: DISPLAY_FONT,
    fontWeight: 800,
  },
  heroLead: {
    display: "block",
    fontSize: { default: 20, [media.tablet]: 26, [DESKTOP]: "min(34px, 2.5vw)" },
    fontWeight: 500,
    lineHeight: 1.06,
    letterSpacing: "-0.025em",
    wordSpacing: "0.05em",
  },
  heroAccent: {
    fontFamily:
      '"Instrument Serif", "Times New Roman", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", serif',
    fontStyle: "italic",
    fontSynthesis: "none",
    fontWeight: 400,
    fontSize: "1.24em",
    lineHeight: 0.8,
    letterSpacing: "-0.01em",
    color: colors.brandGreen800,
    paddingInlineEnd: "0.06em",
  },
  heroBreakLine: {
    display: "block",
    marginTop: "-0.07em",
    marginBottom: "-0.12em",
    fontSize: { default: "10.5vw", [media.tablet]: "7vw", [DESKTOP]: "min(84px, 6vw)" },
    lineHeight: 1.18,
    letterSpacing: "-0.055em",
    whiteSpace: "nowrap",
  },
  heroBreakLineWrap: {
    whiteSpace: "normal",
  },
  heroBreak: {
    position: "relative",
    display: "inline-block",
  },
  heroBreakInk: {
    display: "inline-block",
    paddingInlineEnd: "0.06em",
    backgroundImage:
      "linear-gradient(100deg, var(--color-brand-blue-950) 0%, var(--color-brand-blue-800) 45%, var(--color-brand-blue-600) 100%)",
    backgroundClip: "text",
    WebkitBackgroundClip: "text",
    color: "transparent",
  },
  heroBreakHead: {
    clipPath: "polygon(-5% -20%, 42.7% -20%, 34.3% 120%, -5% 120%)",
  },
  heroBreakTail: {
    position: "absolute",
    top: 0,
    left: 0,
    clipPath: "polygon(42.7% -20%, 105% -20%, 105% 120%, 34.3% 120%)",
    translate: CRACK_GAP,
    animationName: { default: crackOpen, [breakpoints.motionReduce]: "none" },
    animationDuration: "900ms",
    animationDelay: "calc(var(--oo-intro, 0ms) + 920ms)",
    animationTimingFunction: "cubic-bezier(0.2, 1.4, 0.4, 1)",
    animationFillMode: "both",
  },
  heroBreakTailHidden: {
    display: "none",
  },
  heroSubtitle: {
    display: "block",
    fontSize: { default: 16, [media.tablet]: 18, [DESKTOP]: 20 },
    fontWeight: 500,
    lineHeight: 1.3,
    letterSpacing: "0.14em",
    fontFeatureSettings: '"palt"',
  },
  ctaRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: 12,
    paddingTop: 8,
  },
  about: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: { default: 0, [DESKTOP]: 700 },
    paddingBlock: { default: 72, [DESKTOP]: 96 },
    boxSizing: "border-box",
    backgroundColor: colors.paper,
  },
  aboutInner: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 30,
    width: "100%",
    maxWidth: { default: 768, [DESKTOP]: 920 },
  },
  aboutBody: {
    margin: 0,
    inlineSize: `min(${ABOUT_MAX_COLUMNS}em, round(down, 100%, 1em))`,
    fontSize: { default: 16, [DESKTOP]: 18 },
    fontWeight: 500,
    lineHeight: 1.8,
    color: color.ink,
    textAlign: "justify",
    textJustify: "inter-character",
    lineBreak: "strict",
    textWrap: "pretty",
  },
  inkPhrase: {
    transitionProperty: "opacity",
    transitionDuration: "120ms",
    transitionTimingFunction: "linear",
  },
  campusStage: {
    position: "relative",
    width: "100%",
  },
  campusFrame: {
    overflow: "hidden",
    width: "100%",
    aspectRatio: "1440 / 716",
    willChange: "clip-path",
  },
  campusImage: {
    display: "block",
    width: "100%",
    height: "100%",
    objectFit: "cover",
  },
  statsBand: {
    display: "flex",
    flexDirection: { default: "column", [breakpoints.md]: "row" },
    alignItems: { default: "stretch", [breakpoints.md]: "center" },
    gap: { default: 32, [breakpoints.md]: 15.5 },
    minHeight: { default: 0, [breakpoints.md]: 184 },
    paddingBlock: { default: 48, [breakpoints.md]: 0 },
  },
  stat: {
    flexGrow: 1,
    flexBasis: 0,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 8,
    textAlign: "center",
  },
  statText: {
    margin: 0,
    fontSize: 16,
    lineHeight: 1.2,
    color: color.ink,
  },
  statFigure: {
    display: "flex",
    alignItems: "baseline",
    gap: 2,
    margin: 0,
    fontFamily: DISPLAY_FONT,
  },
  statValue: {
    display: "inline-flex",
    fontSize: 60,
    fontWeight: 500,
    lineHeight: 1.1,
    letterSpacing: "-0.03em",
    fontVariantNumeric: "tabular-nums",
  },
  wheel: {
    display: "inline-block",
    overflow: "hidden",
    height: "1.1em",
  },
  wheelColumn: {
    display: "flex",
    flexDirection: "column",
    transform: "translateY(0%)",
    transitionProperty: "transform",
    transitionDuration: { default: "0ms", [breakpoints.motionOk]: "1600ms" },
    transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
  },
  wheelOffset: (transform: string) => ({
    transform,
  }),
  wheelCell: {
    display: "block",
    height: "1.1em",
  },
  visuallyHidden: {
    position: "absolute",
    width: 1,
    height: 1,
    padding: 0,
    margin: -1,
    overflow: "hidden",
    clip: "rect(0, 0, 0, 0)",
    whiteSpace: "nowrap",
    borderWidth: 0,
  },
  statUnit: {
    fontSize: 32,
    fontWeight: 500,
    lineHeight: 1.2,
    color: colors.brandBlue700,
  },
  statDivider: {
    display: { default: "none", [breakpoints.md]: "block" },
    flexShrink: 0,
    width: 1,
    height: 70,
    backgroundColor: "#000000",
  },
  strengths: {
    overflowX: "clip",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: { default: 48, [DESKTOP]: 72 },
    paddingBlock: { default: 72, [DESKTOP]: 144 },
    backgroundColor: colors.paper,
  },
  introBlock: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 16,
    maxWidth: 768,
  },
  quadrants: {
    position: "relative",
    display: "grid",
    gridTemplateColumns: {
      default: "minmax(0, 1fr)",
      [breakpoints.md]: "repeat(2, minmax(0, 1fr))",
    },
    gap: 2,
    width: "100%",
  },
  quadrant: {
    position: "relative",
    isolation: "isolate",
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    gap: 48,
    minHeight: { default: 200, [breakpoints.md]: 280 },
    padding: { default: 24, [DESKTOP]: 40 },
    boxSizing: "border-box",
    color: color.ink,
  },
  quadrantUpper: {
    flexDirection: { default: "column", [breakpoints.md]: "column-reverse" },
  },
  quadrantRight: {
    alignItems: { default: "stretch", [breakpoints.md]: "flex-end" },
    textAlign: { default: "start", [breakpoints.md]: "end" },
  },
  toneBlue: { backgroundColor: "#4668a5", color: "#e6ecf7" },
  toneGray: { backgroundColor: "#e3e3e3", color: "#f1f1f1" },
  toneGreen: { backgroundColor: "#93c170", color: "#a2ca85" },
  toneCream: { backgroundColor: "#fffae5", color: "#fff7d9" },
  pattern: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
    mixBlendMode: "multiply",
    pointerEvents: "none",
    opacity: {
      default: 0,
      [stylex.when.ancestor(":hover")]: 1,
      [stylex.when.ancestor(":focus-within")]: 1,
    },
    transitionProperty: "opacity",
    transitionDuration: "250ms",
    transitionTimingFunction: "ease",
  },
  quadrantText: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    alignItems: "inherit",
    gap: 32,
    flexGrow: 1,
    color: color.ink,
  },
  quadrantInverse: {
    color: "#ffffff",
  },
  quadrantCopy: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
  },
  quadrantTitle: {
    margin: 0,
    fontSize: { default: 20, [DESKTOP]: 24 },
    fontWeight: 700,
    lineHeight: 1.2,
  },
  quadrantSmall: {
    margin: 0,
    fontSize: 14,
    lineHeight: 1.4,
  },
  badge: {
    display: { default: "none", [breakpoints.md]: "block" },
    position: "absolute",
    top: "50%",
    left: "50%",
    zIndex: 1,
    width: 160,
    height: 160,
    marginTop: -80,
    marginLeft: -80,
    borderRadius: "50%",
    backgroundColor: colors.paper,
    boxShadow: "0 0 0 1px rgba(26, 26, 26, 0.08), 0 18px 40px -18px rgba(7, 67, 174, 0.35)",
    pointerEvents: "none",
  },
  badgeSvg: {
    display: "block",
    width: "100%",
    height: "100%",
  },
  badgeText: {
    fontFamily: DISPLAY_FONT,
    fontSize: 10.5,
    fontWeight: 500,
    letterSpacing: "0.12em",
    fill: color.ink,
  },
  badgeCross: {
    color: FOOTER_BLUE,
  },
  products: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    paddingBlock: { default: 72, [DESKTOP]: 96 },
    backgroundColor: color.neutralTint,
  },
  productsCta: {
    paddingTop: 24,
  },
  productGrid: {
    display: "grid",
    gridTemplateColumns: {
      default: "minmax(0, 1fr)",
      [media.tablet]: "repeat(2, minmax(0, 1fr))",
      [DESKTOP]: "repeat(4, minmax(0, 1fr))",
    },
    width: "100%",
    marginTop: { default: 48, [DESKTOP]: 96 },
    scrollMarginTop: `calc(${layout.headerHeight} + 24px)`,
  },
  productCard: {
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
  },
  productImageFrame: {
    overflow: "hidden",
    aspectRatio: "300 / 327",
    backgroundColor: color.blueTint,
  },
  productImage: {
    display: "block",
    width: "100%",
    height: "100%",
    objectFit: "cover",
    transform: { default: null, ":hover": { default: null, [HOVER_MOTION]: "scale(1.04)" } },
    transitionProperty: "transform",
    transitionDuration: "600ms",
    transitionTimingFunction: ease.out,
  },
  productPanel: {
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    gap: 32,
    flexGrow: 1,
    minHeight: { default: 0, [DESKTOP]: 327 },
    padding: 24,
    boxSizing: "border-box",
    backgroundColor: colors.paper,
  },
  productPanelAlt: {
    backgroundColor: PANEL_ALT,
  },
  productTitleBlock: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
  },
  productTitle: {
    margin: 0,
    fontSize: { default: 26, [DESKTOP]: 32 },
    fontWeight: 400,
    lineHeight: 1.2,
    color: color.ink,
  },
  rule: {
    width: "100%",
    height: 1,
    margin: 0,
    borderWidth: 0,
    backgroundColor: colors.line,
  },
  list: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    margin: 0,
    padding: 0,
    listStyleType: "none",
  },
  globalBand: {
    paddingTop: { default: 64, [DESKTOP]: 109 },
    paddingBottom: { default: 64, [DESKTOP]: 101 },
    backgroundColor: colors.paper,
    overflow: "hidden",
  },
  globalRow: {
    display: "flex",
    flexDirection: { default: "column", [DESKTOP]: "row" },
    alignItems: "center",
    gap: 25,
    maxWidth: 1090,
    marginInlineStart: {
      default: 16,
      [media.tablet]: 40,
      [DESKTOP]: `max(${layout.insetFluid}, calc(50% - 522px))`,
    },
    marginInlineEnd: { default: 16, [media.tablet]: 40, [DESKTOP]: layout.insetFluid },
  },
  mapWrap: {
    position: "relative",
    width: "100%",
    maxWidth: 611,
    flexBasis: { default: "auto", [DESKTOP]: 611 },
    flexShrink: 1,
    minWidth: 0,
  },
  mapRing: {
    position: "absolute",
    width: 26,
    height: 10,
    marginLeft: -13,
    marginTop: -5,
    borderRadius: "50%",
    borderWidth: 1.5,
    borderStyle: "solid",
    borderColor: colors.brandBlue700,
    opacity: 0,
    pointerEvents: "none",
  },
  mapRingPulse: {
    animationName: { default: pinPulse, [breakpoints.motionReduce]: "none" },
    animationDuration: "1600ms",
    animationTimingFunction: ease.out,
  },
  mapRingAt: (left: string, top: string, delay: string) => ({
    left,
    top,
    animationDelay: delay,
  }),
  mapImage: {
    display: "block",
    width: "100%",
    height: "auto",
  },
  mapWrapEnter: {
    translate: { default: "0px 0px", [DESKTOP]: "-120px 0px", [breakpoints.motionReduce]: null },
  },
  mapWrapEnterRun: {
    animationName: { default: fadeIn, [DESKTOP]: mapSlideIn, [breakpoints.motionReduce]: "none" },
    animationDuration: `${MAP_SWEEP_MS}ms`,
    animationTimingFunction: MAP_SWEEP_EASE,
    animationFillMode: "both",
  },
  mapSweep: {
    maskImage: {
      default: "linear-gradient(to right, #000 43.5%, transparent 56.5%)",
      [breakpoints.motionReduce]: "none",
    },
    maskSize: "230% 100%",
    maskRepeat: "no-repeat",
    maskPosition: "100% 0%",
    opacity: { default: null, [breakpoints.motionReduce]: 0 },
  },
  mapSweepRun: {
    animationName: { default: mapSweep, [breakpoints.motionReduce]: fadeIn },
    animationDuration: { default: `${MAP_SWEEP_MS}ms`, [breakpoints.motionReduce]: "300ms" },
    animationTimingFunction: MAP_SWEEP_EASE,
    animationFillMode: "both",
  },
  globalCopyEnter: {
    opacity: 0,
    translate: { default: "0px 0px", [DESKTOP]: "-80px 0px", [breakpoints.motionReduce]: null },
  },
  globalCopyEnterRun: {
    animationName: {
      default: fadeIn,
      [DESKTOP]: slideFromLeft,
      [breakpoints.motionReduce]: fadeIn,
    },
    animationDuration: { default: "700ms", [breakpoints.motionReduce]: "300ms" },
    animationDelay: { default: `${MAP_SWEEP_MS / 2}ms`, [breakpoints.motionReduce]: "0ms" },
    animationTimingFunction: ease.out,
    animationFillMode: "both",
  },
  globalCopy: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 16,
    width: "100%",
    maxWidth: { default: "none", [DESKTOP]: 454 },
    flexBasis: { default: "auto", [DESKTOP]: 454 },
    flexShrink: 1,
    minWidth: 0,
  },
  officesBand: {
    paddingTop: 48,
    paddingBottom: { default: 72, [DESKTOP]: 96 },
    backgroundColor: color.neutralTint,
  },
  regions: {
    display: "grid",
    gridTemplateColumns: {
      default: "minmax(0, 1fr)",
      [media.tablet]: "repeat(2, minmax(0, 1fr))",
      [DESKTOP]: "repeat(4, minmax(0, 1fr))",
    },
    gap: 32,
  },
  officeColumn: {
    display: "flex",
    flexDirection: "column",
  },
  officeGroup: {
    display: "flex",
    flexDirection: "column",
    flexGrow: { default: 0, ":last-child": 1 },
  },
  regionHeader: {
    display: "flex",
    alignItems: "center",
    height: 40,
    margin: 0,
    paddingInline: 16,
    backgroundColor: color.blueTint,
    fontSize: 16,
    fontWeight: 700,
    lineHeight: 1.2,
    color: color.ink,
  },
  regionBody: {
    flexGrow: 1,
    padding: 16,
    backgroundColor: colors.paper,
  },
  news: {
    paddingTop: 48,
    paddingBottom: { default: 72, [DESKTOP]: 96 },
    backgroundColor: colors.paper,
  },
  newsInner: {
    display: "flex",
    flexDirection: "column",
    gap: 32,
  },
  accordion: {
    display: "flex",
    flexDirection: "column",
    gap: 12,
    margin: 0,
    padding: 0,
    listStyleType: "none",
  },
  newsItem: {
    paddingBottom: 12,
    backgroundColor: color.neutralTint,
  },
  newsHeading: {
    margin: 0,
  },
  newsTrigger: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    width: "100%",
    paddingTop: 24,
    paddingInline: 24,
    paddingBottom: 12,
    borderWidth: 0,
    backgroundColor: "transparent",
    fontFamily: "inherit",
    fontSize: 16,
    fontWeight: 700,
    lineHeight: 1.2,
    textAlign: "start",
    color: { default: color.ink, ":hover": colors.brandBlue700 },
    cursor: "pointer",
    transitionProperty: "color",
    transitionDuration: "150ms",
    transitionTimingFunction: "ease",
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    outlineColor: colors.brandBlue700,
    outlineOffset: -2,
  },
  newsIconSlot: {
    position: "relative",
    flexShrink: 0,
    width: 16,
    height: 16,
  },
  newsIconLayer: {
    position: "absolute",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    transform: "rotate(0deg)",
    transitionProperty: "transform",
    transitionDuration: { default: "0ms", [breakpoints.motionOk]: "260ms" },
    transitionTimingFunction: ease.out,
  },
  newsIconLayerOpen: {
    transform: "rotate(45deg)",
  },
  newsPanel: {
    overflow: "hidden",
  },
  newsPanelInner: {
    display: "flex",
    flexDirection: "column",
    gap: 12,
    paddingInline: 24,
    paddingBottom: 12,
    overflowWrap: "anywhere",
  },
  zoomReveal: {
    opacity: 0,
    transitionProperty: "opacity, transform",
    transitionDuration: { default: "200ms", [breakpoints.motionOk]: "800ms" },
    transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
  },
  zoomFrom: (transform: string) => ({
    transform: { default: null, [breakpoints.motionOk]: transform },
  }),
  zoomShown: {
    opacity: 1,
    transform: "translateY(0px) scale(1)",
  },
  transitionDelay: (ms: number) => ({
    transitionDelay: `${ms}ms`,
  }),
});

const TONE_STYLES: Record<StrengthTone, StyleXStyles> = {
  blue: styles.toneBlue,
  gray: styles.toneGray,
  green: styles.toneGreen,
  cream: styles.toneCream,
};

const ZOOM_FROM_SCALE = 0.96;
const zoomFrom = (y: number, scale: number) => `translateY(${y}px) scale(${scale})`;

function ZoomReveal({
  children,
  sx,
  style,
  delay = 0,
  y = 24,
  scale = ZOOM_FROM_SCALE,
}: {
  children: ReactNode;
  sx?: StyleXStyles;
  style?: StyleXStyles;
  delay?: number;
  y?: number;
  scale?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const shown = useInView(ref, { once: true, margin: "-80px" });
  const delayMs = reduce ? 0 : Math.round(delay * 1000);
  return (
    <div
      ref={ref}
      {...stylex.props(
        styles.zoomReveal,
        !shown && styles.zoomFrom(zoomFrom(y, scale)),
        shown && styles.zoomShown,
        delayMs > 0 && styles.transitionDelay(delayMs),
        sx,
        style,
      )}
    >
      {children}
    </div>
  );
}

function createScrollSignal(initial = 0) {
  let value = initial;
  const listeners = new Set<(next: number) => void>();
  return {
    get: () => value,
    set: (next: number) => {
      if (next === value) return;
      value = next;
      for (const listener of listeners) listener(next);
    },
    on: (_event: string, listener: (next: number) => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

function Hero({ onOpenContactDialog }: { onOpenContactDialog?: () => void }) {
  const heroRef = useRef<HTMLElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const [blobSignal] = useState(() => createScrollSignal(0));

  useEffect(() => {
    let rafId = 0;
    const update = () => {
      rafId = 0;
      const hero = heroRef.current;
      if (!hero) return;
      const rect = hero.getBoundingClientRect();
      const progress = clamp01(-rect.top / Math.max(rect.height, 1));
      const t = clamp01(progress / BLOB_SCROLL_END);
      blobSignal.set(t * t * (3 - 2 * t) * (reduce ? BLOB_SCROLL_REDUCED : 1));
      if (backdropRef.current) {
        backdropRef.current.style.transform = reduce
          ? ""
          : `translate3d(0, ${(progress * 18).toFixed(3)}%, 0)`;
      }
      if (contentRef.current) {
        contentRef.current.style.transform = reduce
          ? ""
          : `translate3d(0, ${(-progress * 120).toFixed(2)}px, 0)`;
        contentRef.current.style.opacity = reduce ? "" : String(clamp01(1 - progress / 0.75));
      }
    };
    const schedule = () => {
      if (!rafId) rafId = requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      window.removeEventListener("scroll", schedule);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [blobSignal, reduce]);

  const isHan = HAN_SCRIPT.test(
    OPENING_BEFORE + HERO.accent + OPENING_AFTER + CLOSING_LEAD + CLOSING_WORD,
  );

  return (
    <section ref={heroRef} id="top" aria-labelledby="oo-hero-title" {...stylex.props(styles.hero)}>
      <HeroGradeFilter />
      <div ref={backdropRef} aria-hidden="true" {...stylex.props(styles.heroParallax)}>
        <div {...stylex.props(styles.heroBackdrop)}>
          {IMAGES.heroAvifSrcSet ? (
            <picture {...stylex.props(styles.contents)}>
              <source type="image/avif" srcSet={IMAGES.heroAvifSrcSet} sizes="100vw" />
              <img
                ref={imgRef}
                src={IMAGES.hero}
                alt=""
                fetchPriority="high"
                decoding="async"
                {...stylex.props(styles.heroLayer, styles.heroImage)}
              />
            </picture>
          ) : (
            <img
              ref={imgRef}
              src={IMAGES.hero}
              alt=""
              fetchPriority="high"
              decoding="async"
              {...stylex.props(styles.heroLayer, styles.heroImage)}
            />
          )}
          <LiquidImage
            src={IMAGES.hero}
            imageRef={imgRef}
            sx={styles.heroImage}
            fragment={HERO_BLOB_TWIST}
            progress={blobSignal as unknown as ComponentProps<typeof LiquidImage>["progress"]}
          />
          <div {...stylex.props(styles.heroLayer, styles.heroTintColor)} />
          <div {...stylex.props(styles.heroLayer, styles.heroTintScreen)} />
        </div>
      </div>
      <div ref={contentRef} {...stylex.props(styles.shell, styles.inset120, styles.heroContent)}>
        <div {...stylex.props(styles.heroCopy)}>
          <h1 id="oo-hero-title" {...stylex.props(styles.heroTitle)}>
            <span lang={isHan ? undefined : "en"} {...stylex.props(styles.heroHeadline)}>
              <span
                {...stylex.props(
                  styles.heroLead,
                  styles.heroRise,
                  styles.enterDelay(introAfter(0)),
                )}
              >
                {OPENING_BEFORE}
                <span {...stylex.props(styles.heroAccent)}>{HERO.accent}</span>
                {OPENING_AFTER}
              </span>{" "}
              <span
                {...stylex.props(
                  styles.heroLead,
                  styles.heroRise,
                  styles.enterDelay(introAfter(80)),
                )}
              >
                {CLOSING_LEAD}
              </span>{" "}
              <span
                {...stylex.props(styles.heroBreakLine, !CLOSING_CRACKS && styles.heroBreakLineWrap)}
              >
                <span
                  {...stylex.props(
                    styles.heroBreak,
                    styles.heroRise,
                    styles.enterDelay(introAfter(160)),
                  )}
                >
                  <span
                    {...stylex.props(styles.heroBreakInk, CLOSING_CRACKS && styles.heroBreakHead)}
                  >
                    {CLOSING_WORD}
                  </span>
                  <span
                    aria-hidden="true"
                    {...stylex.props(
                      styles.heroBreakInk,
                      CLOSING_CRACKS ? styles.heroBreakTail : styles.heroBreakTailHidden,
                    )}
                  >
                    {CLOSING_WORD}
                  </span>
                </span>
                <span aria-hidden="true" {...stylex.props(styles.heroPeriodSeat)}>
                  <span {...stylex.props(styles.heroPeriod)} />
                </span>
                <span {...stylex.props(styles.visuallyHidden)}>.</span>
              </span>
            </span>{" "}
            <span
              {...stylex.props(
                styles.heroSubtitle,
                styles.heroRise,
                styles.enterDelay(introAfter(240)),
              )}
            >
              {HERO.title}
            </span>
          </h1>
        </div>
        <div {...stylex.props(styles.ctaRow, styles.heroFade, styles.enterDelay(introAfter(600)))}>
          <a
            href={HERO.primary.href}
            {...stylex.props(styles.button, styles.buttonPrimary, styles.buttonHero)}
          >
            {HERO.primary.label}
          </a>
          <a
            href={HERO.secondary.href}
            onClick={(event) => {
              if (onOpenContactDialog) {
                event.preventDefault();
                onOpenContactDialog();
              }
            }}
            {...stylex.props(styles.button, styles.buttonSecondary, styles.buttonHero)}
          >
            {HERO.secondary.label}
          </a>
        </div>
      </div>
    </section>
  );
}

function About({
  onOpenAboutPage,
  onPrefetchAboutPage,
}: {
  onOpenAboutPage?: () => void;
  onPrefetchAboutPage?: () => void;
}) {
  const textRef = useRef<HTMLParagraphElement>(null);
  const phraseRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const sectionRef = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  useBalancedColumns(sectionRef, ABOUT_MAX_COLUMNS);

  useEffect(() => {
    let rafId = 0;
    const update = () => {
      rafId = 0;
      const el = textRef.current;
      if (!el) return;
      if (reduce) {
        for (const node of phraseRefs.current) {
          if (node) node.style.opacity = "";
        }
        return;
      }
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const total = Math.max(0.4 * vh + rect.height, 1);
      const progress = clamp01((0.85 * vh - rect.top) / total);
      for (let i = 0; i < ABOUT_INK_SEGMENTS.length; i += 1) {
        const node = phraseRefs.current[i];
        if (!node) continue;
        const [start, end] = ABOUT_INK_SEGMENTS[i].range;
        const t = clamp01((progress - start) / Math.max(end - start, 0.0001));
        node.style.opacity = (0.48 + t * 0.52).toFixed(3);
      }
    };
    const schedule = () => {
      if (!rafId) rafId = requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      window.removeEventListener("scroll", schedule);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [reduce]);

  return (
    <section
      ref={sectionRef}
      id="about"
      aria-labelledby="oo-about-title"
      {...stylex.props(styles.about, styles.inset124, styles.anchor)}
    >
      <RiseReveal sx={styles.aboutInner}>
        <h2 id="oo-about-title" {...stylex.props(styles.sectionTitle)}>
          {ABOUT.title}
        </h2>
        <p ref={textRef} data-balanced {...stylex.props(styles.aboutBody)}>
          {ABOUT_INK_SEGMENTS.map((segment, index) => (
            <span
              key={segment.text}
              ref={(node) => {
                phraseRefs.current[index] = node;
              }}
              {...stylex.props(styles.inkPhrase)}
            >
              {segment.text}
            </span>
          ))}
        </p>
        <div style={{ display: "flex", justifyContent: "center" }}>
          {onOpenAboutPage ? (
            <button
              type="button"
              onClick={onOpenAboutPage}
              onPointerEnter={onPrefetchAboutPage}
              onFocus={onPrefetchAboutPage}
              {...stylex.props(styles.button, styles.buttonPrimary, styles.buttonCompact)}
            >
              更多
            </button>
          ) : (
            <a
              href={ABOUT.cta.href}
              {...stylex.props(styles.button, styles.buttonPrimary, styles.buttonCompact)}
            >
              {ABOUT.cta.label}
            </a>
          )}
        </div>
      </RiseReveal>
    </section>
  );
}

function DigitWheel({ digit, delay }: { digit: number; delay: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const shown = useInView(ref, { once: true, margin: "-60px" });
  const delayMs = reduce ? 0 : Math.round(delay * 1000);
  return (
    <span ref={ref} {...stylex.props(styles.wheel)}>
      <span
        {...stylex.props(
          styles.wheelColumn,
          shown && styles.wheelOffset(`translateY(${-(10 + digit) * 5}%)`),
          delayMs > 0 && styles.transitionDelay(delayMs),
        )}
      >
        {DIGIT_CELLS.map((cell, index) => (
          <span key={index} {...stylex.props(styles.wheelCell)}>
            {cell}
          </span>
        ))}
      </span>
    </span>
  );
}

function Odometer({ value, offset }: { value: string; offset: number }) {
  return (
    <span aria-hidden="true" {...stylex.props(styles.statValue)}>
      {value
        .split("")
        .map((character, index) =>
          /\d/.test(character) ? (
            <DigitWheel
              key={index}
              digit={Number(character)}
              delay={offset + index * DIGIT_STAGGER}
            />
          ) : (
            <span key={index}>{character}</span>
          ),
        )}
    </span>
  );
}

function StatItem({ stat, index }: { stat: (typeof STATS)[number]; index: number }) {
  return (
    <>
      {index > 0 ? <span aria-hidden="true" {...stylex.props(styles.statDivider)} /> : null}
      <RiseReveal delay={riseDelay(index)} sx={styles.stat}>
        <p {...stylex.props(styles.statText)}>{stat.label}</p>
        <p {...stylex.props(styles.statFigure)}>
          <Odometer value={stat.value} offset={index * STAT_STAGGER} />
          {stat.unit ? (
            <span aria-hidden="true" {...stylex.props(styles.statUnit)}>
              {stat.unit}
            </span>
          ) : null}
          <span {...stylex.props(styles.visuallyHidden)}>
            {stat.value}
            {stat.unit ?? ""}
          </span>
        </p>
      </RiseReveal>
    </>
  );
}

function Campus() {
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const reduce = useReducedMotion();
  const maxProgressRef = useRef(0);

  useEffect(() => {
    let rafId = 0;
    const update = () => {
      rafId = 0;
      const stage = stageRef.current;
      if (!stage) return;
      if (reduce) {
        if (frameRef.current) frameRef.current.style.clipPath = "";
        if (imageRef.current) imageRef.current.style.transform = "";
        return;
      }
      const rect = stage.getBoundingClientRect();
      const vh = window.innerHeight;
      const total = Math.max(0.45 * vh + rect.height / 2, 1);
      const progress = clamp01((vh - rect.top) / total);
      if (progress > maxProgressRef.current) {
        maxProgressRef.current = progress;
      }
      const t = revealProgress(maxProgressRef.current);
      if (frameRef.current) {
        const top = lerp(CLIP_FROM.top, CLIP_TO.top, t);
        const side = lerp(CLIP_FROM.side, CLIP_TO.side, t);
        const bottom = lerp(CLIP_FROM.bottom, CLIP_TO.bottom, t);
        const radius = lerp(CLIP_FROM.radius, CLIP_TO.radius, t);
        frameRef.current.style.clipPath = `inset(${top}% ${side}% ${bottom}% ${side}% round ${radius}px)`;
      }
      if (imageRef.current) {
        imageRef.current.style.transform = `scale(${lerp(1.22, 1, t).toFixed(4)})`;
      }
    };
    const schedule = () => {
      if (!rafId) rafId = requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      window.removeEventListener("scroll", schedule);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [reduce]);

  return (
    <section id="campus" aria-label="R&D and production" {...stylex.props(styles.anchor)}>
      <div ref={stageRef} {...stylex.props(styles.campusStage)}>
        <div ref={frameRef} {...stylex.props(styles.campusFrame)}>
          {IMAGES.campus.avifSrcSet ? (
            <picture {...stylex.props(styles.contents)}>
              <source type="image/avif" srcSet={IMAGES.campus.avifSrcSet} sizes="100vw" />
              <img
                ref={imageRef}
                src={IMAGES.campus.src}
                srcSet={IMAGES.campus.srcSet}
                sizes="100vw"
                alt={IMAGES.campus.alt}
                loading="lazy"
                decoding="async"
                {...stylex.props(styles.campusImage)}
              />
            </picture>
          ) : (
            <img
              ref={imageRef}
              src={IMAGES.campus.src}
              srcSet={IMAGES.campus.srcSet}
              sizes="100vw"
              alt={IMAGES.campus.alt}
              loading="lazy"
              decoding="async"
              {...stylex.props(styles.campusImage)}
            />
          )}
        </div>
      </div>
      <div {...stylex.props(styles.shell, styles.inset132, styles.statsBand)}>
        {STATS.map((stat, index) => (
          <StatItem key={stat.label} stat={stat} index={index} />
        ))}
      </div>
    </section>
  );
}

function IconPattern({ icon }: { icon: StrengthIcon }) {
  const Icon = STRENGTH_ICONS[icon];
  const tileId = useId();
  return (
    <svg aria-hidden="true" {...stylex.props(styles.pattern)}>
      <defs>
        <pattern
          id={tileId}
          x={PATTERN_TILE.x}
          width={PATTERN_TILE.width}
          height={PATTERN_TILE.height}
          patternUnits="userSpaceOnUse"
        >
          {PATTERN_TILE.cells.map(([x, y]) => (
            <Icon key={`${x}-${y}`} x={x} y={y} size={32} strokeWidth={2} absoluteStrokeWidth />
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${tileId})`} />
    </svg>
  );
}

function Strengths() {
  const gridRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const badgeRef = useRef<HTMLDivElement>(null);
  const converge = useQuadrantMotion();
  const reduce = useReducedMotion();

  useEffect(() => {
    let rafId = 0;
    const update = () => {
      rafId = 0;
      const grid = gridRef.current;
      if (!grid) return;
      const rect = grid.getBoundingClientRect();
      const vh = window.innerHeight;
      const approachTotal = Math.max(0.4 * vh + rect.height / 2, 1);
      const approach = clamp01((vh - rect.top) / approachTotal);
      const apart = converge ? 1 - approach : 0;
      for (let i = 0; i < STRENGTHS.length; i += 1) {
        const node = cardRefs.current[i];
        if (!node) continue;
        const [dx, dy] = QUADRANT_DIRECTIONS[i % QUADRANT_DIRECTIONS.length];
        node.style.transform =
          apart > 0
            ? `translate3d(${(apart * dx * 56).toFixed(2)}px, ${(apart * dy * 40).toFixed(2)}px, 0)`
            : "";
      }
      if (badgeRef.current) {
        const passTotal = Math.max(vh + rect.height, 1);
        const pass = clamp01((vh - rect.top) / passTotal);
        badgeRef.current.style.transform = reduce ? "" : `rotate(${(pass * 180).toFixed(2)}deg)`;
      }
    };
    const schedule = () => {
      if (!rafId) rafId = requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      window.removeEventListener("scroll", schedule);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [converge, reduce]);

  return (
    <section
      id="strengths"
      aria-labelledby="oos1-strengths-title"
      {...stylex.props(styles.strengths, styles.inset120, styles.anchor)}
    >
      <RiseReveal sx={styles.introBlock}>
        <h2 id="oos1-strengths-title" {...stylex.props(styles.sectionTitle)}>
          {STRENGTHS_INTRO.title}
        </h2>
        <p {...stylex.props(styles.sectionLead)}>{STRENGTHS_INTRO.lead}</p>
      </RiseReveal>
      <div ref={gridRef} {...stylex.props(styles.quadrants)}>
        {STRENGTHS.map((strength, index) => {
          const [dx, dy] = QUADRANT_DIRECTIONS[index % QUADRANT_DIRECTIONS.length];
          const inverse = strength.tone === "blue";
          const right = dx === 1;
          return (
            <article
              key={strength.title}
              ref={(node) => {
                cardRefs.current[index] = node;
              }}
              aria-labelledby={`oos1-strength-${index}`}
              {...stylex.props(
                styles.quadrant,
                TONE_STYLES[strength.tone],
                dy === -1 && styles.quadrantUpper,
                right && styles.quadrantRight,
                stylex.defaultMarker(),
              )}
            >
              <IconPattern icon={strength.icon} />
              <div {...stylex.props(styles.quadrantText, inverse && styles.quadrantInverse)}>
                <div {...stylex.props(styles.quadrantCopy)}>
                  <h3 id={`oos1-strength-${index}`} {...stylex.props(styles.quadrantTitle)}>
                    {strength.title}
                  </h3>
                  {strength.description ? (
                    <p {...stylex.props(styles.quadrantSmall)}>{strength.description}</p>
                  ) : null}
                </div>
                {null}
              </div>
            </article>
          );
        })}
        <div ref={badgeRef} aria-hidden="true" {...stylex.props(styles.badge)}>
          <svg viewBox="0 0 160 160" {...stylex.props(styles.badgeSvg)}>
            <defs>
              <path
                id="oos1-badge-ring"
                d={`M80,80 m-${RING_RADIUS},0 a${RING_RADIUS},${RING_RADIUS} 0 1,1 ${RING_RADIUS * 2},0 a${RING_RADIUS},${RING_RADIUS} 0 1,1 -${RING_RADIUS * 2},0`}
              />
            </defs>
            <text {...stylex.props(styles.badgeText)}>
              <textPath href="#oos1-badge-ring" textLength={RING_LENGTH} lengthAdjust="spacing">
                WHY FENCHEM · 为什么选择泛成 · WHY FENCHEM · 为什么选择泛成 ·
              </textPath>
            </text>
            <g {...stylex.props(styles.badgeCross)} stroke="currentColor" strokeWidth="1">
              <line x1="80" y1="56" x2="80" y2="104" />
              <line x1="56" y1="80" x2="104" y2="80" />
            </g>
          </svg>
        </div>
      </div>
    </section>
  );
}

function ProductCard({ product, index }: { product: (typeof PRODUCTS)[number]; index: number }) {
  const [imageFailed, setImageFailed] = useState(false);
  return (
    <RiseReveal delay={riseDelay(index)} sx={styles.productCard}>
      <div {...stylex.props(styles.productImageFrame)}>
        {imageFailed ? null : (
          <img
            src={product.image}
            srcSet={product.srcSet}
            sizes="(min-width: 1024px) 300px, 92vw"
            alt={product.english}
            loading="lazy"
            decoding="async"
            onError={() => setImageFailed(true)}
            {...stylex.props(styles.productImage)}
          />
        )}
      </div>
      <ProductSummary
        product={product}
        sx={[styles.productPanel, index % 2 === 1 && styles.productPanelAlt]}
        styles={{
          mutedText: styles.mutedText,
          productTitleBlock: styles.productTitleBlock,
          productTitle: styles.productTitle,
          rule: styles.rule,
          list: styles.list,
        }}
      />
    </RiseReveal>
  );
}

function Products({
  onOpenProductsPage,
  onPrefetchProductsPage,
}: {
  onOpenProductsPage?: () => void;
  onPrefetchProductsPage?: () => void;
}) {
  return (
    <section
      id="products"
      aria-labelledby="oo-products-title"
      {...stylex.props(styles.products, styles.inset120, styles.anchor)}
    >
      <RiseReveal sx={styles.introBlock}>
        <h2 id="oo-products-title" {...stylex.props(styles.sectionTitle)}>
          {PRODUCTS_INTRO.title}
        </h2>
        <p {...stylex.props(styles.sectionLead)}>
          {PRODUCTS_INTRO.lead.split(/(?<=原料，)/).map((line, index) => (
            <Fragment key={line}>
              {index > 0 ? <br /> : null}
              {line}
            </Fragment>
          ))}
        </p>
      </RiseReveal>
      <RiseReveal delay={riseDelay(1)} sx={styles.productsCta}>
        <a
          href="#products-top"
          onClick={(event) => {
            if (onOpenProductsPage) {
              event.preventDefault();
              onOpenProductsPage();
            }
          }}
          onPointerEnter={onPrefetchProductsPage}
          onFocus={onPrefetchProductsPage}
          {...stylex.props(styles.button, styles.buttonPrimary, styles.buttonCompact)}
        >
          {PRODUCTS_INTRO.cta.label}
        </a>
      </RiseReveal>
      <div id="product-list" {...stylex.props(styles.productGrid)}>
        {PRODUCTS.map((product, index) => (
          <ProductCard key={product.title} product={product} index={index} />
        ))}
      </div>
    </section>
  );
}

function Offices() {
  const rowRef = useRef<HTMLDivElement>(null);
  const rowInView = useInView(rowRef, { once: true, amount: 0.5 });
  return (
    <section id="offices" aria-labelledby="oo-offices-title" {...stylex.props(styles.anchor)}>
      <div {...stylex.props(styles.globalBand)}>
        <div ref={rowRef} {...stylex.props(styles.globalRow)}>
          <div
            {...stylex.props(
              styles.mapWrap,
              styles.mapWrapEnter,
              rowInView && styles.mapWrapEnterRun,
            )}
          >
            {IMAGES.officeMap.avifSrcSet ? (
              <picture {...stylex.props(styles.contents)}>
                <source
                  type="image/avif"
                  srcSet={IMAGES.officeMap.avifSrcSet}
                  sizes="(min-width: 1024px) 611px, 92vw"
                />
                <img
                  src={IMAGES.officeMap.src}
                  srcSet={IMAGES.officeMap.srcSet}
                  sizes="(min-width: 1024px) 611px, 92vw"
                  alt={IMAGES.officeMap.alt}
                  width={611}
                  height={321}
                  loading="lazy"
                  decoding="async"
                  {...stylex.props(
                    styles.mapImage,
                    styles.mapSweep,
                    rowInView && styles.mapSweepRun,
                  )}
                />
              </picture>
            ) : (
              <img
                src={IMAGES.officeMap.src}
                srcSet={IMAGES.officeMap.srcSet}
                sizes="(min-width: 1024px) 611px, 92vw"
                alt={IMAGES.officeMap.alt}
                width={611}
                height={321}
                loading="lazy"
                decoding="async"
                {...stylex.props(styles.mapImage, styles.mapSweep, rowInView && styles.mapSweepRun)}
              />
            )}
            {OFFICE_MAP_PINS.map((pin, index) => (
              <span
                key={`${pin.left}-${pin.top}`}
                aria-hidden="true"
                {...stylex.props(
                  styles.mapRing,
                  rowInView && styles.mapRingPulse,
                  styles.mapRingAt(
                    `${pin.left}%`,
                    `${pin.top}%`,
                    `${MAP_SWEEP_MS / 4 + index * MAP_PIN_STAGGER_MS}ms`,
                  ),
                )}
              />
            ))}
          </div>
          <div
            {...stylex.props(
              styles.globalCopy,
              styles.globalCopyEnter,
              rowInView && styles.globalCopyEnterRun,
            )}
          >
            <h2 id="oo-offices-title" {...stylex.props(styles.sectionTitle)}>
              {GLOBAL_INTRO.title}
            </h2>
            <p {...stylex.props(styles.sectionLead)}>{GLOBAL_INTRO.lead}</p>
          </div>
        </div>
      </div>
      <div {...stylex.props(styles.officesBand)}>
        <div {...stylex.props(styles.shell, styles.inset120, styles.regions)}>
          {OFFICE_COLUMNS.map((column, index) => (
            <RiseReveal key={column[0].region} delay={riseDelay(index)} sx={styles.officeColumn}>
              {column.map((group) => (
                <div key={group.region} {...stylex.props(styles.officeGroup)}>
                  <h3 {...stylex.props(styles.regionHeader)}>{group.region}</h3>
                  <ul {...stylex.props(styles.list, styles.regionBody)}>
                    {group.offices.map((office) => (
                      <li key={office} {...stylex.props(styles.mutedText)}>
                        {office}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </RiseReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function AccordionIcon({ open }: { open: boolean }) {
  return (
    <span aria-hidden="true" {...stylex.props(styles.newsIconSlot)}>
      <span {...stylex.props(styles.newsIconLayer, open && styles.newsIconLayerOpen)}>
        <Plus size={16} strokeWidth={2} absoluteStrokeWidth />
      </span>
    </span>
  );
}

function News() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  return (
    <section
      id="news"
      aria-labelledby="oo-news-title"
      {...stylex.props(styles.news, styles.anchor)}
    >
      <div {...stylex.props(styles.shell, styles.inset120, styles.newsInner)}>
        <ZoomReveal>
          <h2 id="oo-news-title" {...stylex.props(styles.sectionTitle)}>
            {NEWS_TITLE}
          </h2>
        </ZoomReveal>
        <ul {...stylex.props(styles.accordion)}>
          {NEWS.map((item, index) => (
            <li key={item.title}>
              <ZoomReveal delay={index * 0.06} sx={styles.newsItem}>
                <NewsAccordion
                  item={item}
                  open={openIndex === index}
                  onToggle={() => setOpenIndex(openIndex === index ? null : index)}
                  icon={<AccordionIcon open={openIndex === index} />}
                  styles={{
                    mutedText: styles.mutedText,
                    newsHeading: styles.newsHeading,
                    newsTrigger: styles.newsTrigger,
                    newsPanel: styles.newsPanel,
                    newsPanelInner: styles.newsPanelInner,
                  }}
                />
              </ZoomReveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function HomeView({
  onOpenAboutPage,
  onPrefetchAboutPage,
  onOpenProductsPage,
  onPrefetchProductsPage,
  onOpenContactDialog,
  onPrefetchContactDialog,
}: {
  onOpenAboutPage: () => void;
  onPrefetchAboutPage: () => void;
  onOpenProductsPage: () => void;
  onPrefetchProductsPage: () => void;
  onOpenContactDialog: () => void;
  onPrefetchContactDialog: () => void;
}) {
  return (
    <>
      <Hero onOpenContactDialog={onOpenContactDialog} />
      <About onOpenAboutPage={onOpenAboutPage} onPrefetchAboutPage={onPrefetchAboutPage} />
      <Campus />
      <Strengths />
      <Products
        onOpenProductsPage={onOpenProductsPage}
        onPrefetchProductsPage={onPrefetchProductsPage}
      />
      <Offices />
      <News />
      <Flow>
        <ContactCta
          id="contact"
          actions={[
            {
              label: "联系我们",
              tone: "primary",
              onClick: onOpenContactDialog,
              onPrefetch: onPrefetchContactDialog,
            },
          ]}
        />
      </Flow>
    </>
  );
}
