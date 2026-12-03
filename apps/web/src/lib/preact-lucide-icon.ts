import type { ComponentChildren } from "preact";
import { createElement, forwardRef } from "preact/compat";

type IconNode = readonly (readonly [string, Readonly<Record<string, string>>])[];

interface IconData {
  readonly name: string;
  readonly size?: number;
  readonly node: IconNode;
  readonly aliases?: readonly string[];
}

interface IconProps {
  readonly color?: string;
  readonly size?: number | string;
  readonly width?: number | string;
  readonly height?: number | string;
  readonly strokeWidth?: number | string;
  readonly absoluteStrokeWidth?: boolean;
  readonly nonScalingStroke?: boolean;
  readonly className?: string;
  readonly children?: ComponentChildren;
  readonly [attribute: string]: unknown;
}

function hasA11yProp(props: IconProps) {
  return Object.keys(props).some((p) => p.startsWith("aria-") || p === "role" || p === "title");
}

export default function createLucideIcon(icon: IconData) {
  const box = icon.size ?? 24;
  const iconClasses = [`lucide-${icon.name}`, ...(icon.aliases ?? []).map((a) => `lucide-${a}`)];
  return forwardRef<SVGSVGElement, IconProps>(
    (
      {
        color = "currentColor",
        size,
        width,
        height,
        strokeWidth = 2,
        absoluteStrokeWidth = false,
        nonScalingStroke = false,
        className = "",
        children,
        ...rest
      },
      ref,
    ) => {
      const svgWidth = width ?? size ?? 24;
      const svgHeight = height ?? size ?? 24;
      const classes = ["lucide", ...iconClasses, ...className.split(" ")]
        .filter((c, i, all) => c.trim() !== "" && all.indexOf(c) === i)
        .join(" ");
      const childList =
        children === undefined ? [] : Array.isArray(children) ? children : [children];
      return createElement(
        "svg",
        {
          ref,
          xmlns: "http://www.w3.org/2000/svg",
          width: svgWidth,
          height: svgHeight,
          fill: "none",
          stroke: color,
          strokeWidth: absoluteStrokeWidth
            ? (Number(strokeWidth) * box) / Number(svgWidth)
            : strokeWidth,
          strokeLinecap: "round",
          strokeLinejoin: "round",
          className: classes,
          viewBox: `0 0 ${box} ${box}`,
          ...(Boolean(children) || hasA11yProp(rest) ? {} : { "aria-hidden": "true" }),
          ...rest,
        },
        ...icon.node.map(([tag, attrs]) =>
          createElement(
            tag,
            nonScalingStroke ? { vectorEffect: "non-scaling-stroke", ...attrs } : attrs,
          ),
        ),
        ...childList,
      );
    },
  );
}
