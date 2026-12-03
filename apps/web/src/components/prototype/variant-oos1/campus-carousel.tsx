import { breakpoints, colors } from "@fenchem-lp/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useInView } from "../shared/use-in-view";
import { type KeyboardEvent, type PointerEvent, type WheelEvent, useRef, useState } from "react";

import { CAMPUS_GALLERY } from "./campus-gallery";
import { color, font } from "./tokens.stylex";

const COUNT = CAMPUS_GALLERY.length;
const LAST = COUNT - 1;
const TRACK_PX = 300;
const THUMB_PX = 22;
const DESKTOP = breakpoints.xl;
const SLIDE_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const COUNTER_GRAY = "#6b7280";
const SLIDE_MS = 520;

const DRAG_START_PX = 6;
const SWIPE_COMMIT = 0.18;
const WHEEL_STEP_PX = 40;
const WHEEL_LOCK_MS = 700;
const EAGER_RANGE = 1;
const SIDE_BLUR_PX = 6;

const CAROUSEL_AVIF_BY_ID: Record<string, string> = {
  lobby: "/prototype/about/about-lobby-600.avif",
  reception: "/prototype/about/campus-reception-600.avif",
  office: "/prototype/about/campus-office-600.avif",
  lab: "/prototype/about/campus-lab-600.avif",
  lounge: "/prototype/about/campus-lounge-600.avif",
  showroom: "/prototype/about/campus-showroom-600.avif",
  aerial: "/prototype/about/campus-aerial-600.avif",
  walkway: "/prototype/about/about-hero-campus-600.avif",
  lake: "/prototype/about/csr-campus-lake-600.avif",
  building: "/prototype/official-site/campus-600.avif",
  grounds: "/prototype/about/campus-grounds-600.avif",
};

type Pose = { x: number; scale: number; opacity: number; dim: number; blur: number; z: number };

const fade = (distance: number, start: number, end: number) =>
  Math.min(1, Math.max(0, (end - distance) / (end - start)));

const poseAt = (offset: number): Pose => {
  const distance = Math.abs(offset);
  const near = Math.min(distance, 1);
  return {
    x: Math.sign(offset) * (near * 96 + Math.max(distance - 1, 0) * 88),
    scale: 1 - near * 0.16,
    opacity: fade(distance, 1.4, 2.2),
    dim: near * 0.18,
    blur: near * SIDE_BLUR_PX,
    z: 100 - Math.round(distance * 10),
  };
};

const wrapOffset = (offset: number) =>
  ((((offset + COUNT / 2) % COUNT) + COUNT) % COUNT) - COUNT / 2;
const wrapIndex = (position: number) => ((position % COUNT) + COUNT) % COUNT;
const pad = (value: number) => String(value).padStart(2, "0");

const dynamic = stylex.create({
  pose: (transform: string, opacity: number, filter: string, zIndex: number) => ({
    transform,
    opacity,
    filter,
    zIndex,
  }),
  focus: (position: string) => ({ objectPosition: position }),
  thumb: (shift: string) => ({ insetInlineStart: shift }),
});

const styles = stylex.create({
  stage: {
    position: "relative",
    display: "flex",
    justifyContent: "center",
    paddingBlock: { default: 16, [DESKTOP]: 24 },
    overflowX: "clip",
    overscrollBehaviorX: "contain",
    touchAction: "pan-y",
    userSelect: "none",
    cursor: { default: "grab", ":active": "grabbing" },
  },
  slot: {
    position: "relative",
    flexShrink: 0,
    width: { default: "calc(100vw - 112px)", [breakpoints.md]: "min(520px, 62vw)", [DESKTOP]: 600 },
    aspectRatio: { default: "4 / 3", [breakpoints.md]: "16 / 10" },
  },
  card: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
    overflow: "hidden",
    padding: 0,
    borderWidth: 0,
    borderRadius: { default: 4, [DESKTOP]: 6 },
    backgroundColor: "#dfe5ee",
    boxShadow: "0 28px 56px -28px rgba(6, 28, 66, 0.45)",
    cursor: "pointer",
    willChange: "transform, filter, opacity",
    transitionProperty: "transform, opacity, filter",
    transitionDuration: { default: "0ms", [breakpoints.motionOk]: `${SLIDE_MS}ms` },
    transitionTimingFunction: SLIDE_EASE,
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 3,
    outlineColor: colors.brandBlue700,
    outlineOffset: 3,
  },
  cardFront: {
    cursor: "zoom-in",
  },
  cardDragging: {
    transitionDuration: "0ms",
  },
  photo: {
    position: "absolute",
    top: 0,
    left: 0,
    display: "block",
    width: "100%",
    height: "100%",
    objectFit: "cover",
    pointerEvents: "none",
  },
  picture: {
    display: "contents",
  },
  head: {
    position: "absolute",
    top: 0,
    insetInlineStart: 0,
    display: "flex",
    alignItems: "center",
    gap: 8,
    width: "100%",
    boxSizing: "border-box",
    padding: { default: "12px 12px 36px", [DESKTOP]: "16px 16px 44px" },
    backgroundImage: "linear-gradient(to bottom, rgba(6, 28, 66, 0.48), rgba(6, 28, 66, 0))",
    fontSize: { default: 12, [DESKTOP]: 13 },
    fontWeight: 600,
    letterSpacing: "0.06em",
    color: colors.paper,
    textAlign: "start",
    textShadow: "0 1px 8px rgba(0, 0, 0, 0.3)",
    pointerEvents: "none",
  },
  headFront: {
    height: "20%",
  },
  avatar: {
    flexShrink: 0,
    width: 26,
    height: 26,
    boxSizing: "border-box",
    padding: 3,
    borderRadius: "50%",
    backgroundColor: colors.paper,
    boxShadow: "0 0 0 1.5px rgba(255, 255, 255, 0.6)",
    objectFit: "cover",
    objectPosition: "0% 50%",
  },
  status: {
    display: "flex",
    alignItems: "baseline",
    justifyContent: "center",
    gap: 11,
    margin: 0,
    marginTop: { default: 8, [DESKTOP]: 12 },
  },
  caption: {
    fontSize: 15,
    fontWeight: 600,
    letterSpacing: "0.08em",
    color: color.ink,
  },
  counter: {
    fontFamily: font.display,
    fontSize: 13,
    fontVariantNumeric: "tabular-nums",
    letterSpacing: "0.08em",
    color: COUNTER_GRAY,
  },
  track: {
    position: "relative",
    width: TRACK_PX,
    height: 3,
    marginInline: "auto",
    marginTop: { default: 14, [DESKTOP]: 18 },
    borderRadius: 999,
    backgroundColor: "rgba(120, 120, 128, 0.16)",
    cursor: "pointer",
    touchAction: "none",
    outlineStyle: { default: "none", ":focus-visible": "solid" },
    outlineWidth: 2,
    outlineColor: colors.brandBlue700,
    outlineOffset: 6,
    "::before": {
      content: '""',
      position: "absolute",
      left: 0,
      right: 0,
      top: -8,
      bottom: -8,
    },
  },
  thumb: {
    position: "absolute",
    top: -1.5,
    width: THUMB_PX,
    height: 6,
    borderRadius: 999,
    backgroundColor: "rgba(17, 17, 17, 0.92)",
    pointerEvents: "none",
    transitionProperty: "inset-inline-start",
    transitionDuration: { default: "0ms", [breakpoints.motionOk]: `${SLIDE_MS}ms` },
    transitionTimingFunction: SLIDE_EASE,
  },
  thumbDirect: {
    transitionDuration: "0ms",
  },
});

type Gesture = { pointerId: number; startX: number; width: number; moved: boolean };

export function CampusCarousel({ onOpen }: { paused: boolean; onOpen: (index: number) => void }) {
  const [position, setPosition] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const regionRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const dragged = useRef(false);
  const wheel = useRef({ total: 0, lockedUntil: 0 });
  const approached = useInView(regionRef, { once: true, margin: "600px 0px" });

  const active = wrapIndex(position);
  const current = CAMPUS_GALLERY[active];
  const step = (delta: number) => setPosition((value) => value + delta);
  const goTo = (index: number) => step(wrapOffset(index - active));
  const shown = drag === null ? active : wrapIndex(position + drag);

  const scrub = (clientX: number, track: HTMLDivElement) => {
    const rect = track.getBoundingClientRect();
    const travel = Math.max(rect.width - THUMB_PX, 1);
    const x = Math.min(travel, Math.max(0, clientX - rect.left - THUMB_PX / 2));
    goTo(Math.round((x / travel) * LAST));
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    dragged.current = false;
    gesture.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      width: slotRef.current?.offsetWidth ?? 1,
      moved: false,
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const tracked = gesture.current;
    if (!tracked || tracked.pointerId !== event.pointerId) return;
    const dx = event.clientX - tracked.startX;
    if (!tracked.moved) {
      if (Math.abs(dx) < DRAG_START_PX) return;
      tracked.moved = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    setDrag(-dx / tracked.width);
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const tracked = gesture.current;
    gesture.current = null;
    if (!tracked?.moved) return;
    dragged.current = true;
    const travelled = -(event.clientX - tracked.startX) / tracked.width;
    const steps =
      Math.abs(travelled) < SWIPE_COMMIT
        ? 0
        : Math.sign(travelled) * Math.max(1, Math.round(Math.abs(travelled)));
    step(steps);
    setDrag(null);
  };

  const onPointerCancel = () => {
    gesture.current = null;
    setDrag(null);
  };

  const onWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    const now = performance.now();
    if (now < wheel.current.lockedUntil) return;
    wheel.current.total += event.deltaX;
    if (Math.abs(wheel.current.total) < WHEEL_STEP_PX) return;
    step(Math.sign(wheel.current.total));
    wheel.current = { total: 0, lockedUntil: now + WHEEL_LOCK_MS };
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    step(event.key === "ArrowRight" ? 1 : -1);
  };

  return (
    <div
      ref={regionRef}
      role="region"
      aria-roledescription="carousel"
      aria-label="Campus photos"
      tabIndex={-1}
      onKeyDown={onKeyDown}
    >
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onWheel={onWheel}
        {...stylex.props(styles.stage)}
      >
        <div ref={slotRef} {...stylex.props(styles.slot)}>
          {CAMPUS_GALLERY.map((photo, index) => {
            const offset = wrapOffset(index - position - (drag ?? 0));
            const placed = poseAt(offset);
            const front = index === active;
            return (
              <button
                key={photo.id}
                type="button"
                tabIndex={front ? 0 : -1}
                inert={placed.opacity === 0}
                aria-label={front ? `View larger: ${photo.english}` : `Show: ${photo.english}`}
                onClick={() => {
                  if (dragged.current) {
                    dragged.current = false;
                    return;
                  }
                  if (front) onOpen(index);
                  else goTo(index);
                }}
                {...stylex.props(
                  styles.card,
                  front && styles.cardFront,
                  drag !== null && styles.cardDragging,
                  dynamic.pose(
                    `translate3d(${placed.x}%, 0, 0) scale(${placed.scale})`,
                    placed.opacity,
                    `brightness(${1 - placed.dim}) blur(${placed.blur}px)`,
                    placed.z,
                  ),
                )}
              >
                {CAROUSEL_AVIF_BY_ID[photo.id] ? (
                  <picture {...stylex.props(styles.picture)}>
                    <source
                      type="image/avif"
                      srcSet={`${CAROUSEL_AVIF_BY_ID[photo.id]} 600w`}
                      sizes="(min-width: 1280px) 600px, (min-width: 768px) min(520px, 62vw), calc(100vw - 112px)"
                    />
                    <img
                      src={photo.image}
                      srcSet={photo.srcSet || undefined}
                      sizes="(min-width: 1280px) 600px, (min-width: 768px) min(520px, 62vw), calc(100vw - 112px)"
                      alt={photo.alt}
                      loading={approached && Math.abs(offset) <= EAGER_RANGE ? "eager" : "lazy"}
                      decoding="async"
                      draggable={false}
                      {...stylex.props(styles.photo, dynamic.focus(photo.focus))}
                    />
                  </picture>
                ) : (
                  <img
                    src={photo.image}
                    srcSet={photo.srcSet || undefined}
                    sizes="(min-width: 1280px) 600px, (min-width: 768px) min(520px, 62vw), calc(100vw - 112px)"
                    alt={photo.alt}
                    loading={approached && Math.abs(offset) <= EAGER_RANGE ? "eager" : "lazy"}
                    decoding="async"
                    draggable={false}
                    {...stylex.props(styles.photo, dynamic.focus(photo.focus))}
                  />
                )}
                <span aria-hidden="true" {...stylex.props(styles.head, front && styles.headFront)}>
                  {front ? null : (
                    <>
                      <svg
                        viewBox="0 0 52 52"
                        aria-hidden="true"
                        focusable="false"
                        {...stylex.props(styles.avatar)}
                      >
                        <use href="/prototype/brand-icons.svg#fenchem-emblem" />
                      </svg>
                      {photo.caption}
                    </>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <p aria-live="polite" {...stylex.props(styles.status)}>
        <span {...stylex.props(styles.caption)}>{current.caption}</span>
        <span lang="en" {...stylex.props(styles.counter)}>
          {pad(active + 1)} / {pad(COUNT)}
        </span>
      </p>
      <div
        role="slider"
        aria-label="Album position"
        aria-orientation="horizontal"
        aria-valuemin={1}
        aria-valuemax={COUNT}
        aria-valuenow={active + 1}
        tabIndex={0}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          scrub(event.clientX, event.currentTarget);
        }}
        onPointerMove={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
          scrub(event.clientX, event.currentTarget);
        }}
        {...stylex.props(styles.track)}
      >
        <span
          {...stylex.props(
            styles.thumb,
            drag !== null && styles.thumbDirect,
            dynamic.thumb(`${(shown / LAST) * (TRACK_PX - THUMB_PX)}px`),
          )}
        />
      </div>
    </div>
  );
}
