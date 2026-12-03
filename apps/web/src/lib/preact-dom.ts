import { createPortal, flushSync } from "preact/compat";

export { createPortal, flushSync };

type ResourceOptions = { as: string };

function appendResource(href: string, options: ResourceOptions, rel: "stylesheet" | "preload") {
  if (document.querySelector(`[href="${CSS.escape(href)}"]`)) return;
  if (options.as === "script" && rel === "stylesheet") {
    const script = document.createElement("script");
    script.async = true;
    script.src = href;
    document.head.append(script);
    return;
  }
  const link = document.createElement("link");
  link.rel = rel;
  link.href = href;
  if (rel === "preload") link.as = options.as;
  document.head.append(link);
}

export function preinit(href: string, options: ResourceOptions) {
  appendResource(href, options, "stylesheet");
}

export function preload(href: string, options: ResourceOptions) {
  appendResource(href, options, "preload");
}
