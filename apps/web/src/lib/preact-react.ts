import compat, { useLayoutEffect, useState } from "preact/compat";

import { isHydrating } from "./preact-hydration";

export {
  Children,
  Component,
  Fragment,
  StrictMode,
  Suspense,
  cloneElement,
  createContext,
  createElement,
  forwardRef,
  isValidElement,
  lazy,
  memo,
  startTransition,
  useCallback,
  useContext,
  useDebugValue,
  useDeferredValue,
  useEffect,
  useId,
  useImperativeHandle,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useTransition,
} from "preact/compat";

export default compat;

export function useSyncExternalStore<T>(
  subscribe: (onChange: () => void) => () => void,
  getSnapshot: () => T,
  getServerSnapshot?: () => T,
): T {
  const [value, setValue] = useState(() =>
    getServerSnapshot && isHydrating() ? getServerSnapshot() : getSnapshot(),
  );
  useLayoutEffect(() => {
    const sync = () => setValue(() => getSnapshot());
    sync();
    return subscribe(sync);
  }, [subscribe, getSnapshot]);
  return value;
}
