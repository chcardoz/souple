/**
 * Robust Selector Engine.
 * Generates stable, semantic identifiers for elements using a priority hierarchy.
 */

import type { RobustSelector, SelectorComponent, SelectorStrategy } from '@souple/shared';
import { detectReactDevTools } from '../fiber/detect.js';
import { getFiberFromElement } from '../fiber/extract.js';
import { getCssPath } from '../utils/dom.js';
import { SELECTOR_STRATEGIES, type SelectorStrategyConfig } from './strategies.js';

export class RobustSelectorEngine {
  private strategies: SelectorStrategyConfig[];
  private fiberAvailable = false;

  constructor() {
    this.strategies = [...SELECTOR_STRATEGIES].sort((a, b) => b.priority - a.priority);
    this.fiberAvailable = detectReactDevTools();
  }

  /**
   * Generate a robust selector for the given element.
   * Returns a primary selector with fallbacks for disambiguation.
   */
  select(element: HTMLElement): RobustSelector {
    const components: SelectorComponent[] = [];

    for (const strategy of this.strategies) {
      if (strategy.name === 'component' && !this.fiberAvailable) {
        continue;
      }

      const result = strategy.extract(element);
      if (result) {
        components.push({
          strategy: strategy.name as SelectorStrategy,
          value: result.value,
          specificity: result.specificity,
        });
      }
    }

    if (components.length === 0) {
      throw new Error('Could not generate selector for element');
    }

    const [primary, ...fallbacks] = components;
    const description = this.buildDescription(primary, element);

    return {
      primary,
      fallbacks: fallbacks.slice(0, 3),
      cssSelector: getCssPath(element),
      confidence: this.calculateConfidence(primary, fallbacks),
      description,
    };
  }

  /**
   * Check if React DevTools fiber integration is available.
   */
  isFiberAvailable(): boolean {
    return this.fiberAvailable;
  }

  private calculateConfidence(primary: SelectorComponent, fallbacks: SelectorComponent[]): number {
    const baseConfidence = primary.specificity;
    const fallbackBoost = Math.min(fallbacks.length * 0.05, 0.15);
    return Math.min(baseConfidence + fallbackBoost, 1.0);
  }

  private buildDescription(primary: SelectorComponent, element: HTMLElement): string {
    const strategy = this.strategies.find((s) => s.name === primary.strategy);
    const baseDesc = strategy?.describe(primary.value) ?? 'unknown element';

    const context = this.getContextHint(element);
    return context ? `${baseDesc} in ${context}` : baseDesc;
  }

  private getContextHint(element: HTMLElement): string | null {
    let parent = element.parentElement;
    let depth = 0;

    while (parent && depth < 5) {
      const landmark = parent.getAttribute('aria-label') ?? parent.getAttribute('data-section');
      if (landmark) return `"${landmark}"`;

      const componentName = this.getComponentNameFromFiber(parent);
      if (componentName) return `<${componentName}>`;

      parent = parent.parentElement;
      depth++;
    }

    return null;
  }

  /**
   * Extract component name from Fiber node if available.
   */
  private getComponentNameFromFiber(element: HTMLElement): string | null {
    if (!this.fiberAvailable) return null;

    const fiber = getFiberFromElement(element);
    const typeName = fiber?.type;
    if (typeof typeName === 'object' && typeName !== null && 'name' in typeName) {
      const name = (typeName as { name?: string }).name;
      if (name && !name.startsWith('_')) {
        return name;
      }
    }
    return null;
  }
}

export * from './aria.js';
export { SELECTOR_STRATEGIES } from './strategies.js';
export * from './testid.js';
export * from './text.js';
