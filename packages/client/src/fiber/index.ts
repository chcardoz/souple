/**
 * React Fiber integration module.
 * Provides component information extraction via React DevTools hook.
 */

export {
  detectReactDevTools,
  type FiberNode,
  getDevToolsHook,
  type ReactDevToolsHook,
} from './detect.js';
export { extractComponentInfo, getFiberFromElement } from './extract.js';
