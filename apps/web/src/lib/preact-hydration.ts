let hydrating = false;

export function isHydrating() {
  return hydrating;
}

export function setHydrating(next: boolean) {
  hydrating = next;
}
