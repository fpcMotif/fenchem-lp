import { useEffect, useState, type RefObject } from "react";

type UseInViewOptions = {
  once?: boolean;
  margin?: string;
  amount?: number | "some" | "all";
};

function resolveThreshold(amount?: number | "some" | "all"): number {
  if (amount === "all") return 1;
  if (amount === "some" || amount === undefined) return 0;
  return amount;
}

export function useInView(
  ref: RefObject<Element | null>,
  { once = false, margin, amount }: UseInViewOptions = {},
): boolean {
  const [inView, setInView] = useState(
    () => typeof window !== "undefined" && typeof IntersectionObserver === "undefined",
  );

  useEffect(() => {
    if (once && inView) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (!entry) return;
        if (entry.isIntersecting) {
          setInView(true);
          if (once) observer.disconnect();
        } else if (!once) {
          setInView(false);
        }
      },
      {
        rootMargin: margin,
        threshold: resolveThreshold(amount),
      },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, once, margin, amount, inView]);

  return inView;
}
