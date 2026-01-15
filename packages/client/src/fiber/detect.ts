/**
 * React DevTools detection utilities.
 */

export interface ReactDevToolsHook {
  renderers: Map<
    number,
    {
      findFiberByHostInstance: (el: Element) => FiberNode | null;
    }
  >;
}

export interface FiberNode {
  type:
    | {
        name?: string;
        displayName?: string;
      }
    | string;
  _debugSource?: {
    fileName: string;
    lineNumber: number;
    columnNumber: number;
  };
  _debugOwner?: FiberNode;
  return?: FiberNode;
}

declare global {
  interface Window {
    __REACT_DEVTOOLS_GLOBAL_HOOK__?: ReactDevToolsHook;
  }
}

let devToolsHook: ReactDevToolsHook | null = null;

/**
 * Detects if React DevTools are available and caches the hook.
 */
export function detectReactDevTools(): boolean {
  if (typeof window === 'undefined') return false;

  devToolsHook = window.__REACT_DEVTOOLS_GLOBAL_HOOK__ ?? null;
  return devToolsHook !== null && devToolsHook.renderers.size > 0;
}

/**
 * Gets the cached DevTools hook if available.
 */
export function getDevToolsHook(): ReactDevToolsHook | null {
  return devToolsHook;
}
