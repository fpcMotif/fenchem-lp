import { breakpoints, colors } from "@fenchem-lp/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Menu, Search, X } from "lucide-react";
import {
  Fragment,
  Suspense,
  lazy,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type KeyboardEvent,
  type RefObject,
} from "react";

import { INTRO_REVEAL_MS, introStyles, useIntro } from "@/components/prototype/shared/intro";
import { useReducedMotion } from "@/components/prototype/use-reduced-motion";
import { getOos1PageCssHref, type Oos1CssKey } from "@/lib/oos1-css-manifest";
import { useOos1Search } from "@/lib/oos1-search";

import { Flow } from "../shared/flow";
import { FooterLegal } from "../shared/footer-content";
import {
  COPYRIGHT,
  FOOTER_COLUMNS,
  FOOTER_LOGO_ALT,
  NAV_ITEMS,
  PRODUCT_MENU,
} from "./shell-content";
import { color, ease, font, layout, media, zIndex } from "./tokens.stylex";
import { useActiveSection } from "./use-active-section";

let resolvedHomeView: typeof import("./home-view").HomeView | null = null;
let resolvedAboutView: typeof import("./about-view").AboutView | null = null;
let resolvedProductsView: typeof import("./products-view").ProductsView | null = null;
let resolvedInsightsView: typeof import("./insights-view").InsightsView | null = null;
let resolvedNewsView: typeof import("./news-view").NewsView | null = null;
let resolvedContactView: typeof import("./contact-view").ContactView | null = null;

const loadHomeView = () =>
  import("./home-view").then((m) => {
    resolvedHomeView = m.HomeView;
    return m;
  });
const loadAboutView = () =>
  import("./about-view").then((m) => {
    resolvedAboutView = m.AboutView;
    return m;
  });
const loadProductsView = () =>
  import("./products-view").then((m) => {
    resolvedProductsView = m.ProductsView;
    return m;
  });
const loadInsightsView = () =>
  import("./insights-view").then((m) => {
    resolvedInsightsView = m.InsightsView;
    return m;
  });
const loadNewsView = () =>
  import("./news-view").then((m) => {
    resolvedNewsView = m.NewsView;
    return m;
  });
const loadContactView = () =>
  import("./contact-view").then((m) => {
    resolvedContactView = m.ContactView;
    return m;
  });
const loadSplitDialog = () => import("../contact-dialog-lab/variants/split");

const HomeView = lazy(() => loadHomeView().then((m) => ({ default: m.HomeView })));
const AboutView = lazy(() => loadAboutView().then((m) => ({ default: m.AboutView })));
const ProductsView = lazy(() => loadProductsView().then((m) => ({ default: m.ProductsView })));
const InsightsView = lazy(() => loadInsightsView().then((m) => ({ default: m.InsightsView })));
const NewsView = lazy(() => loadNewsView().then((m) => ({ default: m.NewsView })));
const ContactView = lazy(() => loadContactView().then((m) => ({ default: m.ContactView })));
const SplitDialog = lazy(() => loadSplitDialog().then((m) => ({ default: m.SplitDialog })));

const VIEW_LOADERS: Partial<Record<View, () => Promise<unknown>>> = {
  home: loadHomeView,
  about: loadAboutView,
  products: loadProductsView,
  insights: loadInsightsView,
  news: loadNewsView,
  contact: loadContactView,
};

const FOOTER_BLUE = "#294f92";
const DESKTOP = breakpoints.xl;
const FOOTER_ROW = "@media (min-width: 560px)";
const MOBILE_MOTION = "@media (max-width: 559.98px) and (prefers-reduced-motion: no-preference)";

const NAV_SECTION_IDS = NAV_ITEMS.map((item) => item.href.slice(1));

const fadeIn = stylex.keyframes({
  "0%": { opacity: 0 },
  "100%": { opacity: 1 },
});

const dropdownEnter = stylex.keyframes({
  "0%": { opacity: 0, transform: "translateY(-4px) scale(0.96)" },
  "100%": { opacity: 1, transform: "translateY(0px) scale(1)" },
});

const menuEnter = stylex.keyframes({
  "0%": { opacity: 0, transform: "translateY(-8px)" },
  "100%": { opacity: 1, transform: "translateY(0px)" },
});

const styles = stylex.create({
  root: {
    position: "relative",
    backgroundColor: color.pageTint,
    color: color.ink,
    fontFamily: font.body,
    WebkitFontSmoothing: "antialiased",
    MozOsxFontSmoothing: "grayscale",
    "::selection": {
      backgroundColor: colors.brandBlue100,
      color: colors.brandBlue950,
    },
  },
  page: {
    position: "relative",
    backgroundColor: colors.paper,
  },
  skipLink: {
    position: "absolute",
    top: 16,
    insetInlineStart: 16,
    zIndex: 3,
    paddingBlock: 12,
    paddingInline: 16,
    backgroundColor: colors.paper,
    color: colors.brandBlue700,
    fontSize: 16,
    lineHeight: 1.2,
    textDecoration: "none",
    transform: { default: "translateY(-200%)", ":focus-visible": "none" },
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    outlineColor: colors.brandBlue700,
    outlineOffset: 2,
  },
  mainTarget: {
    outlineStyle: "none",
  },
  viewFallback: {
    minHeight: "100svh",
  },
  shell: {
    width: "100%",
    marginInline: "auto",
    boxSizing: "border-box",
  },
  inset120: {
    paddingInline: { default: 16, [media.tablet]: 40, [DESKTOP]: layout.insetFluid },
  },
  header: {
    position: "fixed",
    top: 0,
    insetInline: 0,
    zIndex: zIndex.header,
    backgroundColor: "transparent",
    transitionProperty: "background-color, box-shadow",
    transitionDuration: "200ms",
    transitionTimingFunction: "ease",
  },
  headerSolid: {
    backgroundColor: "rgba(255, 255, 255, 0.94)",
    backdropFilter: "blur(20px)",
    boxShadow: "0 1px 0 0 rgba(26, 26, 26, 0.08)",
  },
  headerInner: {
    display: "grid",
    gridTemplateColumns: "1fr auto 1fr",
    alignItems: "start",
    height: layout.headerHeight,
    paddingInlineStart: { default: 16, [media.tablet]: 40, [DESKTOP]: layout.insetFluid },
    paddingInlineEnd: { default: 16, [media.tablet]: 40, [DESKTOP]: layout.insetFluid118 },
  },
  logoLink: {
    display: "block",
    gridColumn: "1",
    justifySelf: "start",
    marginTop: 15,
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    outlineColor: colors.brandBlue700,
    outlineOffset: 4,
  },
  logo: {
    display: "block",
    width: { default: 136, [breakpoints.md]: "clamp(124px, 11.18vw, 161px)" },
    height: "auto",
    aspectRatio: "161 / 52",
  },
  nav: {
    display: { default: "none", [breakpoints.md]: "flex" },
    gridColumn: "2",
    marginTop: 23,
  },
  navCollapsed: {
    position: "absolute",
    visibility: "hidden",
    pointerEvents: "none",
  },
  navLink: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    height: 40,
    paddingInline: { default: "clamp(8px, 1.38vw, 20px)", [DESKTOP]: 20 },
    whiteSpace: "nowrap",
    fontSize: { default: "clamp(14px, 1.11vw, 16px)", [DESKTOP]: 16 },
    fontWeight: 500,
    lineHeight: 1.2,
    color: { default: color.ink, ":hover": colors.brandBlue700 },
    textDecoration: "none",
    transitionProperty: "color",
    transitionDuration: "150ms",
    transitionTimingFunction: "ease",
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    outlineColor: colors.brandBlue700,
  },
  navLinkActive: {
    "::after": {
      content: '""',
      position: "absolute",
      insetInlineStart: { default: "clamp(9px, 1.38vw, 21px)", [DESKTOP]: 21 },
      insetInlineEnd: { default: "clamp(8px, 1.38vw, 20px)", [DESKTOP]: 20 },
      bottom: 3,
      height: 1,
      backgroundColor: "#0743a2",
    },
  },
  headerActions: {
    display: "flex",
    gridColumn: "3",
    justifySelf: "end",
    alignItems: "center",
    gap: 12,
    marginTop: 25,
  },
  searchPill: {
    display: { default: "none", [breakpoints.md]: "flex" },
    alignItems: "center",
    gap: 8,
    width: { default: "clamp(112px, 11.8vw, 170px)", [DESKTOP]: 170 },
    height: 38,
    paddingInline: { default: 12, [DESKTOP]: 16 },
    boxSizing: "border-box",
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.ink,
    borderRadius: 19,
    backgroundColor: { default: "transparent", ":hover": "rgba(7, 67, 174, 0.06)" },
    color: color.ink,
    cursor: "pointer",
    transitionProperty: "background-color",
    transitionDuration: "150ms",
    transitionTimingFunction: "ease",
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    outlineColor: colors.brandBlue700,
    outlineOffset: 2,
  },
  searchPlaceholder: {
    fontFamily: `Arial, ${font.body}`,
    fontSize: 14,
    lineHeight: 1.2,
    color: color.bodyText,
  },
  langButton: {
    paddingBlock: 10,
    paddingInline: 6,
    marginBlock: -10,
    marginInline: -6,
    borderWidth: 0,
    backgroundColor: "transparent",
    fontFamily: "inherit",
    fontSize: 16,
    lineHeight: 1.2,
    color: color.ink,
    cursor: "pointer",
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    outlineColor: colors.brandBlue700,
    outlineOffset: -2,
  },
  menuButton: {
    display: { default: "inline-flex", [breakpoints.md]: "none" },
    alignItems: "center",
    justifyContent: "center",
    width: 44,
    height: 44,
    marginBlock: -3,
    marginInlineEnd: -8,
    padding: 0,
    borderWidth: 0,
    borderRadius: 22,
    backgroundColor: { default: "transparent", ":hover": "rgba(7, 67, 174, 0.06)" },
    color: color.ink,
    cursor: "pointer",
    transitionProperty: "background-color",
    transitionDuration: "150ms",
    transitionTimingFunction: "ease",
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    outlineColor: colors.brandBlue700,
    outlineOffset: 2,
  },
  menuButtonShown: {
    display: "inline-flex",
  },
  menuPanel: {
    position: "absolute",
    top: layout.headerHeight,
    insetInline: 0,
    paddingBlock: 8,
    paddingInline: { default: 8, [media.tablet]: 32 },
    backgroundColor: colors.paper,
    boxShadow: "0 24px 48px -12px rgba(0, 0, 0, 0.12), 0 1px 0 0 rgba(0, 0, 0, 0.06)",
    animationName: { default: menuEnter, [breakpoints.motionReduce]: fadeIn },
    animationDuration: { default: "200ms", [breakpoints.motionReduce]: "150ms" },
    animationTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
  },
  menuList: {
    display: "flex",
    flexDirection: "column",
    margin: 0,
    padding: 0,
    listStyleType: "none",
  },
  menuLink: {
    display: "flex",
    alignItems: "center",
    minHeight: 48,
    paddingInline: 8,
    fontSize: 16,
    fontWeight: 500,
    lineHeight: 1.2,
    color: { default: color.ink, ":hover": colors.brandBlue700 },
    textDecoration: "none",
    transitionProperty: "color",
    transitionDuration: "150ms",
    transitionTimingFunction: "ease",
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    outlineColor: colors.brandBlue700,
    outlineOffset: -2,
  },
  menuLinkActive: {
    color: colors.brandBlue700,
  },
  menuSubList: {
    display: "flex",
    flexDirection: "column",
    margin: 0,
    paddingBlock: 0,
    paddingInlineStart: 16,
    paddingInlineEnd: 0,
    listStyleType: "none",
  },
  menuSubLink: {
    minHeight: 40,
    fontSize: 15,
    fontWeight: 400,
    color: { default: color.bodyText, ":hover": colors.brandBlue700 },
  },
  navItem: {
    position: "relative",
    display: "flex",
  },
  navDropdownWrap: {
    position: "absolute",
    top: "100%",
    left: "50%",
    transform: "translateX(-50%)",
    zIndex: 10,
    paddingTop: 10,
  },
  navDropdown: {
    minWidth: 164,
    margin: 0,
    padding: 5,
    listStyleType: "none",
    boxSizing: "border-box",
    backgroundImage:
      "linear-gradient(165deg, rgba(255, 255, 255, 0.36) 0%, rgba(255, 255, 255, 0.16) 52%, rgba(235, 243, 255, 0.24) 100%)",
    backdropFilter: "blur(24px) saturate(190%)",
    WebkitBackdropFilter: "blur(24px) saturate(190%)",
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: "rgba(255, 255, 255, 0.48)",
    borderRadius: 16,
    boxShadow:
      "inset 0 1px 0 0 rgba(255, 255, 255, 0.82), inset 0 -0.5px 0 0 rgba(255, 255, 255, 0.28), 0 18px 40px -14px rgba(11, 42, 92, 0.16), 0 1px 3px rgba(11, 42, 92, 0.05)",
    transformOrigin: "top center",
    animationName: { default: dropdownEnter, [breakpoints.motionReduce]: fadeIn },
    animationDuration: { default: "180ms", [breakpoints.motionReduce]: "100ms" },
    animationTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
  },
  navDropdownLink: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 36,
    paddingInline: 18,
    borderRadius: 11,
    whiteSpace: "nowrap",
    fontSize: 14,
    fontWeight: 450,
    letterSpacing: "0.03em",
    color: { default: "rgba(18, 24, 38, 0.88)", ":hover": colors.brandBlue700 },
    backgroundColor: {
      default: "transparent",
      ":hover": "rgba(255, 255, 255, 0.44)",
    },
    boxShadow: {
      default: "none",
      ":hover": "inset 0 1px 0 rgba(255, 255, 255, 0.72), 0 2px 8px -2px rgba(11, 42, 92, 0.06)",
    },
    textDecoration: "none",
    transitionProperty: "color, background-color, box-shadow",
    transitionDuration: "180ms",
    transitionTimingFunction: ease.out,
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    outlineColor: colors.brandBlue700,
    outlineOffset: -2,
  },
  footer: {
    paddingTop: 64,
    paddingBottom: 48,
    backgroundColor: FOOTER_BLUE,
    color: colors.paper,
  },
  footerInner: {
    display: "flex",
    flexDirection: "column",
    gap: 30,
  },
  footerTop: {
    display: "flex",
    flexDirection: { default: "column", [DESKTOP]: "row" },
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: { default: 28, [DESKTOP]: 40 },
  },
  footerLogo: {
    display: "block",
    width: 225,
    height: 73,
    objectFit: "cover",
    filter: "brightness(0) invert(1)",
  },
  footerColumns: {
    display: "grid",
    gridTemplateColumns: {
      default: "minmax(0, 1fr)",
      [FOOTER_ROW]: "repeat(3, max-content)",
      [DESKTOP]: "repeat(3, 210px)",
    },
    justifyContent: { default: "start", [FOOTER_ROW]: "space-between", [DESKTOP]: "start" },
    alignItems: "start",
    columnGap: { default: 0, [FOOTER_ROW]: 24, [DESKTOP]: 32 },
    rowGap: 24,
    paddingInline: { default: 0, [FOOTER_ROW]: "clamp(40px, 8vw, 88px)", [DESKTOP]: 0 },
    width: { default: "100%", [DESKTOP]: "auto" },
  },
  footerColumn: {
    display: "flex",
    flexDirection: "column",
    gap: { default: 12, [DESKTOP]: 35 },
    minWidth: 0,
  },
  footerHeading: {
    margin: 0,
    fontSize: 16,
    fontWeight: 700,
    lineHeight: 1.2,
  },
  footerLinks: {
    display: "flex",
    flexDirection: "column",
    gap: { default: 10, [DESKTOP]: 15 },
    margin: 0,
    padding: 0,
    fontSize: 16,
    lineHeight: 1.2,
    listStyleType: "none",
  },
  footerLink: {
    fontSize: 16,
    lineHeight: 1.2,
    color: colors.paper,
    textDecoration: { default: "none", ":hover": "underline" },
    opacity: {
      default: 1,
      ":active": { default: 0.65, [FOOTER_ROW]: 1 },
    },
    transitionProperty: "opacity",
    transitionDuration: "150ms",
    transitionTimingFunction: "cubic-bezier(0.2, 0, 0, 1)",
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    outlineColor: colors.paper,
    outlineOffset: 2,
  },
  footerLinkStatic: {
    cursor: "default",
    textDecoration: "none",
  },
  footerRule: {
    width: "100%",
    height: 1,
    margin: 0,
    borderWidth: 0,
    backgroundColor: colors.paper,
  },
  footerBottom: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  copyright: {
    margin: 0,
    minWidth: 0,
    fontSize: 12,
    lineHeight: 1.5,
  },
  social: {
    display: "flex",
    flexShrink: 0,
    alignItems: "center",
    gap: 12,
  },
  socialLink: {
    display: "block",
    width: 32,
    height: 32,
    padding: 6,
    margin: -6,
    opacity: { default: 0.65, ":hover": 1, ":active": 1 },
    transform: {
      default: "scale(1)",
      ":active": { default: "scale(1)", [MOBILE_MOTION]: "scale(0.96)" },
    },
    transitionProperty: { default: "opacity, transform", [FOOTER_ROW]: "opacity" },
    transitionDuration: "150ms",
    transitionTimingFunction: {
      default: "cubic-bezier(0.2, 0, 0, 1)",
      [FOOTER_ROW]: "ease",
    },
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    outlineColor: colors.paper,
    outlineOffset: -2,
  },
  socialIcon: {
    display: "block",
    width: 20,
    height: 20,
  },
});

function useScrolledPastTop() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return scrolled;
}

const NAV_CLEARANCE = 12;

function useNavFits(
  innerRef: RefObject<HTMLDivElement | null>,
  navRef: RefObject<HTMLElement | null>,
) {
  const [fits, setFits] = useState(true);
  useEffect(() => {
    const inner = innerRef.current;
    const nav = navRef.current;
    if (!inner || !nav) return;
    const measure = () => {
      const style = getComputedStyle(inner);
      const room =
        inner.clientWidth -
        parseFloat(style.paddingInlineStart) -
        parseFloat(style.paddingInlineEnd);
      const side = Math.max(
        ...Array.from(inner.children, (child) =>
          child === nav ? 0 : child.getBoundingClientRect().width,
        ),
      );
      setFits(nav.scrollWidth + 2 * (side + NAV_CLEARANCE) <= room);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(inner);
    observer.observe(nav);
    void document.fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, [innerRef, navRef]);
  return fits;
}

export type View = "home" | "about" | "products" | "insights" | "news" | "contact";
export type AboutPageProps = { onNavigateHome: (hash?: string) => void };
export type SubPageProps = AboutPageProps;
export type ProductsPageProps = SubPageProps & { category?: { id: string } };
export type HomePageProps = {
  onNavigate: (view: View, targetId?: string) => void;
  onOpenContactDialog: () => void;
};

function LogoMark() {
  return (
    <svg viewBox="0 0 161 52" aria-hidden="true" focusable="false" {...stylex.props(styles.logo)}>
      <use href="/prototype/brand-icons.svg#fenchem-logo" />
    </svg>
  );
}

function SiteHeader({
  currentView,
  onNavigate,
  onOpenContactDialog,
  onPrefetchView,
  onPrefetchContactDialog,
}: {
  currentView?: View;
  onNavigate?: (view: View, targetId?: string, category?: string) => void;
  onOpenContactDialog?: () => void;
  onPrefetchView?: (view: View) => void;
  onPrefetchContactDialog?: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [productsOpen, setProductsOpen] = useState(false);
  const prefetchHref = (href: string) => {
    if (href === "#top") onPrefetchView?.("home");
    else if (href === "#about") onPrefetchView?.("about");
    else if (href === "#products") onPrefetchView?.("products");
    else if (href === "#insights") onPrefetchView?.("insights");
    else if (href === "#news") onPrefetchView?.("news");
    else if (href === "#contact") {
      if (onOpenContactDialog) onPrefetchContactDialog?.();
      else onPrefetchView?.("contact");
    }
  };
  const openCategory = (event: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    if (!onNavigate) return;
    event.preventDefault();
    onNavigate("products", "products-top", id);
    setProductsOpen(false);
    setMenuOpen(false);
  };
  const menuId = useId();
  const scrolled = useScrolledPastTop();
  const activeId = useActiveSection(NAV_SECTION_IDS);
  const innerRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const navFits = useNavFits(innerRef, navRef);
  const closeOnEscape = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Escape") return;
    if (menuOpen) setMenuOpen(false);
    setProductsOpen(false);
  };
  const isActive = (href: string) => {
    if (href === "#about") return currentView === "about";
    if (href === "#products") return currentView === "products";
    if (href === "#insights") return currentView === "insights";
    if (href === "#news") return currentView === "news";
    if (href === "#contact") return currentView === "contact";
    if (currentView !== "home") return false;
    return href.slice(1) === activeId;
  };

  const handleItemClick = (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (!onNavigate) return;
    if (href === "#about") {
      event.preventDefault();
      onNavigate("about", "about-top");
      setMenuOpen(false);
      return;
    }
    if (href === "#products") {
      event.preventDefault();
      onNavigate("products", "products-top");
      setMenuOpen(false);
      return;
    }
    if (href === "#insights") {
      event.preventDefault();
      onNavigate("insights", "insights-top");
      setMenuOpen(false);
      return;
    }
    if (href === "#news") {
      event.preventDefault();
      onNavigate("news", "news-top");
      setMenuOpen(false);
      return;
    }
    if (href === "#contact") {
      event.preventDefault();
      if (onOpenContactDialog) {
        onOpenContactDialog();
      } else if (onNavigate) {
        onNavigate("contact", "contact-top");
      }
      setMenuOpen(false);
      return;
    }
    if (href === "#top") {
      if (currentView !== "home") {
        event.preventDefault();
        onNavigate("home", "top");
      }
      setMenuOpen(false);
      return;
    }
    if (currentView !== "home") {
      event.preventDefault();
      onNavigate("home", href.slice(1));
      setMenuOpen(false);
    }
  };
  return (
    <header
      onKeyDown={closeOnEscape}
      {...stylex.props(styles.header, (scrolled || menuOpen) && styles.headerSolid)}
    >
      <div ref={innerRef} {...stylex.props(styles.shell, styles.headerInner)}>
        <a
          href="#top"
          aria-label="FENCHEM home"
          onClick={(event) => {
            if (currentView !== "home" && onNavigate) {
              event.preventDefault();
              onNavigate("home", "top");
            }
          }}
          onPointerEnter={() => onPrefetchView?.("home")}
          onFocus={() => onPrefetchView?.("home")}
          {...stylex.props(styles.logoLink)}
        >
          <LogoMark />
        </a>
        <nav
          ref={navRef}
          aria-label="Main"
          {...stylex.props(styles.nav, !navFits && styles.navCollapsed)}
        >
          {NAV_ITEMS.map((item) => {
            const link = (
              <a
                href={item.href}
                aria-current={isActive(item.href) ? "location" : undefined}
                onClick={(event) => handleItemClick(event, item.href)}
                onPointerEnter={() => prefetchHref(item.href)}
                onFocus={() => prefetchHref(item.href)}
                {...stylex.props(styles.navLink, isActive(item.href) && styles.navLinkActive)}
              >
                {item.label}
              </a>
            );
            if (item.href !== "#products") return <Fragment key={item.href}>{link}</Fragment>;
            return (
              <div
                key={item.href}
                onMouseEnter={() => setProductsOpen(true)}
                onMouseLeave={() => setProductsOpen(false)}
                onFocus={() => setProductsOpen(true)}
                onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) setProductsOpen(false);
                }}
                {...stylex.props(styles.navItem)}
              >
                {link}
                {productsOpen ? (
                  <div {...stylex.props(styles.navDropdownWrap)}>
                    <ul aria-label="产品与应用" {...stylex.props(styles.navDropdown)}>
                      {PRODUCT_MENU.map((entry) => (
                        <li key={entry.id}>
                          <a
                            href="#products"
                            onClick={(event) => openCategory(event, entry.id)}
                            onPointerEnter={() => onPrefetchView?.("products")}
                            onFocus={() => onPrefetchView?.("products")}
                            {...stylex.props(styles.navDropdownLink)}
                          >
                            {entry.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            );
          })}
        </nav>
        <div {...stylex.props(styles.headerActions)}>
          <button type="button" {...stylex.props(styles.searchPill)}>
            <Search size={16} strokeWidth={2} absoluteStrokeWidth aria-hidden="true" />
            <span {...stylex.props(styles.searchPlaceholder)}>AI 搜索</span>
          </button>
          <button
            type="button"
            aria-label="CN, switch language"
            {...stylex.props(styles.langButton)}
          >
            CN
          </button>
          <button
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls={menuId}
            onClick={() => setMenuOpen((open) => !open)}
            {...stylex.props(styles.menuButton, !navFits && styles.menuButtonShown)}
          >
            {menuOpen ? (
              <X size={24} strokeWidth={2} absoluteStrokeWidth aria-hidden="true" />
            ) : (
              <Menu size={24} strokeWidth={2} absoluteStrokeWidth aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
      {menuOpen ? (
        <nav id={menuId} aria-label="Main" {...stylex.props(styles.menuPanel)}>
          <ul {...stylex.props(styles.menuList)}>
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  aria-current={isActive(item.href) ? "location" : undefined}
                  onClick={(event) => handleItemClick(event, item.href)}
                  onPointerEnter={() => prefetchHref(item.href)}
                  onFocus={() => prefetchHref(item.href)}
                  {...stylex.props(styles.menuLink, isActive(item.href) && styles.menuLinkActive)}
                >
                  {item.label}
                </a>
                {item.href === "#products" ? (
                  <ul {...stylex.props(styles.menuSubList)}>
                    {PRODUCT_MENU.map((entry) => (
                      <li key={entry.id}>
                        <a
                          href="#products"
                          onClick={(event) => openCategory(event, entry.id)}
                          onPointerEnter={() => onPrefetchView?.("products")}
                          onFocus={() => onPrefetchView?.("products")}
                          {...stylex.props(styles.menuLink, styles.menuSubLink)}
                        >
                          {entry.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </header>
  );
}

function SiteFooter({
  onNavigate,
  onOpenContactDialog,
  onPrefetchView,
  onPrefetchContactDialog,
}: {
  onNavigate?: (view: View, targetId?: string) => void;
  onOpenContactDialog?: () => void;
  onPrefetchView?: (view: View) => void;
  onPrefetchContactDialog?: () => void;
}) {
  return (
    <footer {...stylex.props(styles.footer)}>
      <div {...stylex.props(styles.shell, styles.inset120, styles.footerInner)}>
        <div {...stylex.props(styles.footerTop)}>
          <svg
            viewBox="0 0 161 52"
            width={225}
            height={73}
            role="img"
            aria-label={FOOTER_LOGO_ALT}
            {...stylex.props(styles.footerLogo)}
          >
            <use href="/prototype/brand-icons.svg#fenchem-logo" />
          </svg>
          <nav aria-label="Footer" {...stylex.props(styles.footerColumns)}>
            {FOOTER_COLUMNS.map((column) => (
              <div key={column.heading} {...stylex.props(styles.footerColumn)}>
                <h3 {...stylex.props(styles.footerHeading)}>{column.heading}</h3>
                <ul {...stylex.props(styles.footerLinks)}>
                  {column.links.map((link) => {
                    const page = link.page;
                    return (
                      <li key={link.label}>
                        {page ? (
                          <a
                            href={page === "contact" ? "#contact" : `#${page}-top`}
                            onClick={(event) => {
                              event.preventDefault();
                              if (page === "contact") {
                                onOpenContactDialog?.();
                                return;
                              }
                              onNavigate?.(page, `${page}-top`);
                            }}
                            onPointerEnter={() =>
                              page === "contact"
                                ? onPrefetchContactDialog?.()
                                : onPrefetchView?.(page)
                            }
                            onFocus={() =>
                              page === "contact"
                                ? onPrefetchContactDialog?.()
                                : onPrefetchView?.(page)
                            }
                            {...stylex.props(styles.footerLink)}
                          >
                            {link.label}
                          </a>
                        ) : (
                          <span {...stylex.props(styles.footerLink, styles.footerLinkStatic)}>
                            {link.label}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <hr {...stylex.props(styles.footerRule)} />
        <FooterLegal
          copyright={COPYRIGHT}
          styles={{
            footerBottom: styles.footerBottom,
            copyright: styles.copyright,
            social: styles.social,
          }}
        >
          <a href="#top" aria-label="LinkedIn" {...stylex.props(styles.socialLink)}>
            <svg
              viewBox="0 0 20 20"
              aria-hidden="true"
              focusable="false"
              {...stylex.props(styles.socialIcon)}
            >
              <use href="/prototype/brand-icons.svg#icon-linkedin" />
            </svg>
          </a>
          <a href="#top" aria-label="WeChat" {...stylex.props(styles.socialLink)}>
            <svg
              viewBox="0 0 20 20"
              aria-hidden="true"
              focusable="false"
              {...stylex.props(styles.socialIcon)}
            >
              <use href="/prototype/brand-icons.svg#icon-wechat" />
            </svg>
          </a>
        </FooterLegal>
      </div>
    </footer>
  );
}

type ScrollTarget = { id: string; behavior: ScrollBehavior };

function ScrollToTargetAfterViewMounts({ target }: { target: ScrollTarget | null }) {
  useEffect(() => {
    if (!target) return;
    document.getElementById(target.id)?.scrollIntoView({ behavior: target.behavior });
  }, [target]);
  return null;
}

const viewFromPage = (page: unknown, startView: View): View => {
  if (page === "about" || page === "home") return page;
  if (page === "products" || page === "produces") return "products";
  if (page === "insights" || page === "insight") return "insights";
  if (page === "news") return "news";
  if (page === "contact") return "contact";
  return startView;
};

export async function preloadOos1View(page?: string | null): Promise<void> {
  const target = viewFromPage(page, "home");
  await VIEW_LOADERS[target]?.();
}

function ensureOos1Css(key: Oos1CssKey) {
  if (import.meta.env.DEV || typeof document === "undefined") return;
  if (key !== "dialog" && document.querySelector(`style[data-critical-css="oos1:${key}"]`)) {
    return;
  }
  if (document.querySelector(`link[data-oos1-css="${key}"]`)) return;
  const href = getOos1PageCssHref(key);
  if (!href) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  link.setAttribute("data-oos1-css", key);
  document.head.appendChild(link);
}
export function VariantOOS1({
  AboutPage,
  ProductsPage,
  InsightsPage,
  NewsPage,
  ContactPage,
  HomePage,
  startView = "home",
}: {
  HomePage?: ComponentType<HomePageProps>;
  AboutPage?: ComponentType<SubPageProps>;
  ProductsPage?: ComponentType<ProductsPageProps>;
  InsightsPage?: ComponentType<SubPageProps>;
  NewsPage?: ComponentType<SubPageProps>;
  ContactPage?: ComponentType<SubPageProps>;
  startView?: View;
}) {
  const reduce = useReducedMotion();
  const intro = useIntro();
  const introVars = {
    "--oo-intro": intro === "play" ? `${INTRO_REVEAL_MS}ms` : "0ms",
  } as CSSProperties;
  useEffect(() => {
    if (reduce) return;
    const root = document.documentElement;
    const previous = root.style.scrollBehavior;
    root.style.scrollBehavior = "smooth";
    return () => {
      root.style.scrollBehavior = previous;
    };
  }, [reduce]);

  const { page } = useOos1Search();
  const [view, setView] = useState<View>(() => viewFromPage(page, startView));
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [scrollTarget, setScrollTarget] = useState<ScrollTarget | null>(null);

  const [productsCategory, setProductsCategory] = useState<{ id: string }>();

  const handleNavigate = (targetView: View, targetId?: string, category?: string) => {
    ensureOos1Css(targetView);
    if (category) setProductsCategory({ id: category });
    setView(targetView);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (targetView === startView) {
        url.searchParams.delete("page");
      } else {
        url.searchParams.set("page", targetView);
      }
      url.hash = targetId ? `#${targetId}` : "";
      window.history.pushState({}, "", url.toString());
      const behavior: ScrollBehavior = reduce ? "auto" : "smooth";
      if (targetId) {
        setScrollTarget({ id: targetId, behavior });
      } else {
        window.scrollTo({ top: 0, behavior });
      }
    }
  };

  const openContactDialog = () => {
    ensureOos1Css("dialog");
    setContactModalOpen(true);
  };
  const prefetchView = (targetView: View) => {
    if (targetView === view) return;
    void VIEW_LOADERS[targetView]?.();
  };
  const prefetchContactDialog = () => {
    void loadSplitDialog();
  };
  const handleSubpageNavigate = (target?: string) => {
    if (target === "contact") {
      openContactDialog();
      return;
    }
    handleNavigate(
      target === "products" ? "products" : "home",
      target === "products" ? "products-top" : target,
    );
  };

  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const nextView = viewFromPage(params.get("page"), startView);
      ensureOos1Css(nextView);
      setView(nextView);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [startView]);

  const ActiveAboutPage = AboutPage ?? resolvedAboutView ?? AboutView;
  const ActiveProductsPage = ProductsPage ?? resolvedProductsView ?? ProductsView;
  const ActiveInsightsPage = InsightsPage ?? resolvedInsightsView ?? InsightsView;
  const ActiveNewsPage = NewsPage ?? resolvedNewsView ?? NewsView;
  const ActiveContactPage = ContactPage ?? resolvedContactView ?? ContactView;
  const ActiveHomeView = resolvedHomeView ?? HomeView;

  return (
    <div lang="zh-CN" {...stylex.props(styles.root)} style={introVars}>
      <a href="#main-content" {...stylex.props(styles.skipLink)}>
        跳到主要内容
      </a>
      <SiteHeader
        currentView={view}
        onNavigate={handleNavigate}
        onOpenContactDialog={openContactDialog}
        onPrefetchView={prefetchView}
        onPrefetchContactDialog={prefetchContactDialog}
      />
      <div {...stylex.props(styles.page, intro === "play" && introStyles.pageReveal)}>
        <main id="main-content" tabIndex={-1} {...stylex.props(styles.mainTarget)}>
          <Suspense fallback={<div {...stylex.props(styles.viewFallback)} />}>
            {view === "about" ? (
              <ActiveAboutPage onNavigateHome={handleSubpageNavigate} />
            ) : view === "products" ? (
              <ActiveProductsPage
                category={productsCategory}
                onNavigateHome={handleSubpageNavigate}
              />
            ) : view === "insights" ? (
              <ActiveInsightsPage onNavigateHome={handleSubpageNavigate} />
            ) : view === "news" ? (
              <ActiveNewsPage onNavigateHome={handleSubpageNavigate} />
            ) : view === "contact" ? (
              <ActiveContactPage onNavigateHome={(target) => handleNavigate("home", target)} />
            ) : HomePage ? (
              <HomePage onNavigate={handleNavigate} onOpenContactDialog={openContactDialog} />
            ) : (
              <ActiveHomeView
                onOpenAboutPage={() => handleNavigate("about", "about-top")}
                onPrefetchAboutPage={() => prefetchView("about")}
                onOpenProductsPage={() => handleNavigate("products", "products-top")}
                onPrefetchProductsPage={() => prefetchView("products")}
                onOpenContactDialog={openContactDialog}
                onPrefetchContactDialog={prefetchContactDialog}
              />
            )}
            <ScrollToTargetAfterViewMounts target={scrollTarget} />
          </Suspense>
        </main>
        <Flow>
          <SiteFooter
            onNavigate={handleNavigate}
            onOpenContactDialog={openContactDialog}
            onPrefetchView={prefetchView}
            onPrefetchContactDialog={prefetchContactDialog}
          />
        </Flow>
      </div>
      {contactModalOpen ? (
        <Suspense fallback={null}>
          <SplitDialog subject={null} onClose={() => setContactModalOpen(false)} />
        </Suspense>
      ) : null}
    </div>
  );
}

export default VariantOOS1;
