/**
 * Capture Context Builder.
 * Orchestrates element capture with styles, DOM, screenshot, and selector.
 */

import type { CaptureContext, ElementMetadata, SourceCandidate } from '@souple/shared';
import { extractComponentInfo } from '../fiber/extract.js';
import { RobustSelectorEngine } from '../selectors/index.js';
import { extractComputedStyles } from './computed-styles.js';
import { serializeDomSnippet } from './dom-snippet.js';
import { captureScreenshot } from './screenshot.js';

export interface CaptureOptions {
  includeScreenshot?: boolean;
  screenshotQuality?: number;
  domSnippetDepth?: number;
}

const DEFAULT_OPTIONS: Required<CaptureOptions> = {
  includeScreenshot: true,
  screenshotQuality: 0.8,
  domSnippetDepth: 3,
};

export class CaptureContextBuilder {
  private selectorEngine: RobustSelectorEngine;

  constructor() {
    this.selectorEngine = new RobustSelectorEngine();
  }

  /**
   * Build a complete capture context for an element.
   */
  async build(
    element: HTMLElement,
    instruction: string,
    options: CaptureOptions = {}
  ): Promise<CaptureContext> {
    const opts = { ...DEFAULT_OPTIONS, ...options };

    const selector = this.selectorEngine.select(element);
    const component = extractComponentInfo(element) ?? undefined;

    const [styles, screenshot] = await Promise.all([
      extractComputedStyles(element),
      opts.includeScreenshot
        ? captureScreenshot(element, { quality: opts.screenshotQuality })
        : Promise.resolve(undefined),
    ]);

    const domSnippet = serializeDomSnippet(element, { maxDepth: opts.domSnippetDepth });

    return {
      selector,
      element: this.extractMetadata(element),
      styles,
      domSnippet,
      component,
      screenshot,
      instruction,
      candidates: [] as SourceCandidate[],
      capturedAt: new Date().toISOString(),
    };
  }

  /**
   * Extract element metadata.
   */
  private extractMetadata(element: HTMLElement): ElementMetadata {
    const rect = element.getBoundingClientRect();
    const attributes: Record<string, string> = {};

    for (const attr of element.attributes) {
      if (!['class', 'style'].includes(attr.name)) {
        attributes[attr.name] = attr.value;
      }
    }

    return {
      tagName: element.tagName.toLowerCase(),
      id: element.id || undefined,
      classNames: [...element.classList],
      attributes,
      boundingRect: {
        x: Math.round(rect.x),
        y: Math.round(rect.y),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      },
      textContent: element.textContent?.slice(0, 200)?.trim(),
    };
  }

  /**
   * Get the selector engine instance.
   */
  getSelectorEngine(): RobustSelectorEngine {
    return this.selectorEngine;
  }
}

export { extractComputedStyles, summarizeStyles } from './computed-styles.js';
export { serializeDomSnippet } from './dom-snippet.js';
export { captureScreenshot, captureViewportScreenshot } from './screenshot.js';
