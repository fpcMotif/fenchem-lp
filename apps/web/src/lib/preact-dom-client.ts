import { hydrate, options, type ComponentChild, type VNode } from "preact";

import { isHydrating, setHydrating } from "./preact-hydration";

const PREACT_ID = /P\d+-\d+/;

interface ElementProps {
  readonly [name: string]: unknown;
}

function adoptClientIds(dom: Element, props: ElementProps) {
  for (const [name, value] of Object.entries(props)) {
    if (typeof value !== "string" || !PREACT_ID.test(value)) continue;
    const attribute = name === "htmlFor" ? "for" : name;
    if (dom.getAttribute(attribute) !== value) dom.setAttribute(attribute, value);
  }
}

const previousDiffed = options.diffed?.bind(options);
options.diffed = (vnode: VNode) => {
  if (isHydrating() && typeof vnode.type === "string") {
    const dom = (vnode as VNode & { __e?: Element | null }).__e;
    if (dom) adoptClientIds(dom, vnode.props as ElementProps);
  }
  previousDiffed?.(vnode);
};

function removeReactSuspenseMarkers(container: Element) {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_COMMENT);
  const markers: Comment[] = [];
  while (walker.nextNode()) {
    const comment = walker.currentNode as Comment;
    if (/^\/?\$[?!]?$/.test(comment.data)) markers.push(comment);
  }
  for (const marker of markers) marker.remove();
}

export function hydrateRoot(container: Element, children: ComponentChild) {
  removeReactSuspenseMarkers(container);
  setHydrating(true);
  try {
    hydrate(children, container);
  } finally {
    setHydrating(false);
  }
}
