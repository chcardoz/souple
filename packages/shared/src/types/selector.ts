/**
 * Robust selector types for element identification.
 * Uses a priority hierarchy of strategies to generate stable, semantic identifiers.
 */

export type SelectorStrategy =
  | 'testid'
  | 'aria-role'
  | 'aria-label'
  | 'component'
  | 'text'
  | 'semantic'
  | 'id'
  | 'css';

export interface SelectorComponent {
  strategy: SelectorStrategy;
  value: string;
  specificity: number;
}

export interface RobustSelector {
  /** Primary identifier - most stable */
  primary: SelectorComponent;

  /** Fallback chain for disambiguation */
  fallbacks: SelectorComponent[];

  /** Original CSS selector for debugging */
  cssSelector: string;

  /** Confidence score 0-1 */
  confidence: number;

  /** Human-readable description */
  description: string;
}

export interface SelectorStrategyConfig {
  name: SelectorStrategy;
  priority: number;
  extract: (element: HTMLElement) => SelectorResult | null;
  describe: (value: string) => string;
}

export interface SelectorResult {
  value: string;
  specificity: number;
}
