/**
 * @souple/client
 * Browser-side UI for visual element capture and AI-powered code editing.
 */

import { render } from 'preact';
import { Inspector, type InspectorProps } from './components/Inspector.js';

export interface InitOptions extends InspectorProps {
  container?: HTMLElement;
}

let mounted = false;
let container: HTMLElement | null = null;

/**
 * Initialize the Souple client inspector.
 */
export function init(options: InitOptions = {}): () => void {
  if (mounted) {
    console.warn('Souple client already initialized');
    return () => destroy();
  }

  container = options.container ?? createContainer();
  document.body.appendChild(container);

  render(<Inspector {...options} />, container);
  mounted = true;

  return () => destroy();
}

/**
 * Destroy the Souple client inspector.
 */
export function destroy(): void {
  if (!mounted || !container) return;

  render(null, container);
  container.remove();
  container = null;
  mounted = false;
}

/**
 * Check if the client is currently mounted.
 */
export function isInitialized(): boolean {
  return mounted;
}

function createContainer(): HTMLElement {
  const el = document.createElement('div');
  el.id = 'souple-root';
  el.style.cssText = 'position: fixed; inset: 0; pointer-events: none; z-index: 999990;';
  el.innerHTML = '<style>* { pointer-events: auto; }</style>';
  return el;
}

export {
  CaptureContextBuilder,
  captureScreenshot,
  extractComputedStyles,
} from './capture/index.js';
export { Inspector } from './components/Inspector.js';
export { NaturalInput, Suggestions } from './components/NaturalInput.js';
export { MultiOverlay, Overlay } from './components/Overlay.js';
export { PropertyPanel } from './components/PropertyPanel.js';
export { detectReactDevTools, extractComponentInfo, getFiberFromElement } from './fiber/index.js';
export { useCapture } from './hooks/useCapture.js';
export { useElementSelect } from './hooks/useElementSelect.js';
export { useWebSocket } from './hooks/useWebSocket.js';
export * from './selectors/aria.js';
export { RobustSelectorEngine, SELECTOR_STRATEGIES } from './selectors/index.js';
export * from './selectors/testid.js';
export * from './selectors/text.js';

export * from './utils/dom.js';
export * from './utils/styles.js';
