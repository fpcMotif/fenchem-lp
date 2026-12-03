import { createContext, useContext } from "react";

export type Oos1Search = {
  page?: string;
  compare?: string;
};

export const Oos1SearchContext = createContext<Oos1Search | null>(null);

export function readWindowOos1Search(): Oos1Search {
  if (typeof window === "undefined") return {};
  const params = new URLSearchParams(window.location.search);
  return {
    page: params.get("page") ?? undefined,
    compare: params.get("compare") ?? undefined,
  };
}

export function useOos1Search(): Oos1Search {
  const fromContext = useContext(Oos1SearchContext);
  if (fromContext !== null) return fromContext;
  return readWindowOos1Search();
}
