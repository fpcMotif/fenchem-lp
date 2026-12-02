import { useState, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { useReducedMotion } from "../use-reduced-motion";

type CollapseTransition = {
  duration?: number;
  ease?: readonly number[] | string;
};

function resolveEasing(ease: CollapseTransition["ease"]): string {
  if (Array.isArray(ease) && ease.length === 4) {
    return `cubic-bezier(${ease.join(",")})`;
  }
  if (typeof ease === "string") {
    return ease;
  }
  return "cubic-bezier(0.22,1,0.36,1)";
}

export function Collapse({
  open,
  children,
  transition,
  style,
  ...props
}: Omit<ComponentPropsWithoutRef<"div">, "children"> & {
  open: boolean;
  children: ReactNode;
  transition?: CollapseTransition;
}) {
  const reduce = useReducedMotion();
  const [mounted, setMounted] = useState(open);

  if (open && !mounted) {
    setMounted(true);
  }

  const duration = reduce ? 0 : (transition?.duration ?? 0.25);
  const easing = resolveEasing(transition?.ease);
  const rowTransition = duration > 0 ? `grid-template-rows ${duration}s ${easing}` : "none";
  const opacityTransition = duration > 0 ? `opacity ${duration}s ${easing}` : "none";

  return (
    <div {...props} inert={!open} aria-hidden={!open} style={{ ...style, overflow: "hidden" }}>
      <div
        style={{
          display: "grid",
          gridTemplateRows: open ? "1fr" : "0fr",
          transition: rowTransition,
        }}
      >
        <div
          style={{
            minHeight: 0,
            overflow: "hidden",
            opacity: open ? 1 : 0,
            transition: opacityTransition,
          }}
        >
          {mounted ? children : null}
        </div>
      </div>
    </div>
  );
}
