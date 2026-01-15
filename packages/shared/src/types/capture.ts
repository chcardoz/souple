/**
 * Capture context types for structured element capture.
 * Combines selector, metadata, styles, and source mapping candidates.
 */

import type { RobustSelector } from './selector.js';
import type { SourceCandidate } from './source-map.js';

export interface CaptureContext {
  /** Robust selector for the element */
  selector: RobustSelector;

  /** Element metadata */
  element: ElementMetadata;

  /** Computed styles (diff from defaults) */
  styles: ComputedStyleDiff;

  /** DOM snippet (outerHTML, trimmed) */
  domSnippet: string;

  /** React component info (if available) */
  component?: ComponentInfo;

  /** Screenshot (WebP, base64) */
  screenshot?: string;

  /** User's natural language instruction */
  instruction: string;

  /** Source file candidates with scores */
  candidates: SourceCandidate[];

  /** Capture timestamp */
  capturedAt: string;
}

export interface ElementMetadata {
  tagName: string;
  id?: string;
  classNames: string[];
  attributes: Record<string, string>;
  boundingRect: BoundingRect;
  textContent?: string;
}

export interface BoundingRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ComputedStyleDiff {
  display?: string;
  position?: string;
  width?: string;
  height?: string;
  padding?: string;
  margin?: string;
  backgroundColor?: string;
  color?: string;
  fontSize?: string;
  fontWeight?: string;
  fontFamily?: string;
  borderRadius?: string;
  border?: string;
  boxShadow?: string;
  gap?: string;
  flexDirection?: string;
  alignItems?: string;
  justifyContent?: string;
  gridTemplateColumns?: string;
  opacity?: string;
  transform?: string;
  transition?: string;
  tailwindClasses?: string[];
}

export interface ComponentInfo {
  name: string;
  displayName?: string;
  sourceFile?: string;
  sourceLine?: number;
  ownerChain: string[];
}
