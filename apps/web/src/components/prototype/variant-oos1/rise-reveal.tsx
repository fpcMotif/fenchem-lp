import { breakpoints } from "@fenchem-lp/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { StyleXStyles } from "@stylexjs/stylex";
import { useRef, type ReactNode } from "react";

import { useReducedMotion } from "@/components/prototype/use-reduced-motion";

import { useInView } from "../shared/use-in-view";

const styles = stylex.create({
  reveal: {
    opacity: 0,
    transform: { default: null, [breakpoints.motionOk]: "translateY(16px)" },
    transitionProperty: "opacity, transform",
    transitionDuration: { default: "200ms", [breakpoints.motionOk]: "450ms" },
    transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
  },
  shown: {
    opacity: 1,
    transform: "translateY(0px)",
  },
});

const dynamic = stylex.create({
  delay: (ms: number) => ({ transitionDelay: `${ms}ms` }),
});

type RiseProps = {
  children: ReactNode;
  sx?: StyleXStyles;
  style?: StyleXStyles;
  delay?: number;
};

export function RiseReveal({ children, sx, style, delay = 0 }: RiseProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const shown = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
  const delayMs = reduce ? 0 : Math.round(delay * 1000);
  return (
    <div
      ref={ref}
      {...stylex.props(
        styles.reveal,
        shown && styles.shown,
        delayMs > 0 && dynamic.delay(delayMs),
        sx,
        style,
      )}
    >
      {children}
    </div>
  );
}
