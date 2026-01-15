/**
 * Source mapping types for file location.
 * Supports hybrid AST + ripgrep approach with scoring-based ranking.
 */

export interface SourceCandidate {
  /** Absolute file path */
  file: string;

  /** Relative path from project root */
  relativePath: string;

  /** Line number (1-indexed) */
  line: number;

  /** Column number (1-indexed) */
  column?: number;

  /** Matched component or element name */
  matchedName?: string;

  /** Code snippet around the match */
  snippet: string;

  /** Confidence score 0-1 */
  score: number;

  /** How this candidate was found */
  source: 'ast' | 'ripgrep' | 'fiber';

  /** Scoring breakdown */
  scoreBreakdown: ScoreBreakdown;
}

export interface ScoreBreakdown {
  selectorMatch: number;
  classIntersection: number;
  componentMatch: number;
  pathHeuristic: number;
  textMatch: number;
}

export interface ASTIndexEntry {
  file: string;
  components: ComponentEntry[];
  elements: ElementEntry[];
  classes: Set<string>;
  testIds: Set<string>;
}

export interface ComponentEntry {
  name: string;
  line: number;
  column: number;
  props: string[];
  jsxElements: string[];
}

export interface ElementEntry {
  tagName: string;
  line: number;
  column: number;
  classes: string[];
  testId?: string;
  ariaLabel?: string;
  textContent?: string;
}
