/**
 * Computed style extraction with diff from browser defaults.
 */

import type { ComputedStyleDiff } from '@souple/shared';
import { extractTailwindClasses } from '../utils/styles.js';

const DEFAULT_STYLES: Record<string, string> = {
  display: 'block',
  position: 'static',
  backgroundColor: 'rgba(0, 0, 0, 0)',
  color: 'rgb(0, 0, 0)',
  fontSize: '16px',
  fontWeight: '400',
  fontFamily: 'serif',
  padding: '0px',
  margin: '0px',
  width: 'auto',
  height: 'auto',
  border: '0px none rgb(0, 0, 0)',
  borderRadius: '0px',
  boxShadow: 'none',
  gap: 'normal',
  flexDirection: 'row',
  alignItems: 'normal',
  justifyContent: 'normal',
  gridTemplateColumns: 'none',
  opacity: '1',
  transform: 'none',
  transition: 'all 0s ease 0s',
};

const STYLE_PROPERTIES = [
  'display',
  'position',
  'width',
  'height',
  'padding',
  'margin',
  'backgroundColor',
  'color',
  'fontSize',
  'fontWeight',
  'fontFamily',
  'borderRadius',
  'border',
  'boxShadow',
  'gap',
  'flexDirection',
  'alignItems',
  'justifyContent',
  'gridTemplateColumns',
  'opacity',
  'transform',
  'transition',
] as const;

/**
 * Convert camelCase to kebab-case for CSS property access.
 */
function toKebabCase(str: string): string {
  return str.replace(/[A-Z]/g, (match) => `-${match.toLowerCase()}`);
}

/**
 * Extract computed styles that differ from browser defaults.
 */
export async function extractComputedStyles(element: HTMLElement): Promise<ComputedStyleDiff> {
  const computed = getComputedStyle(element);
  const diff: ComputedStyleDiff = {};

  for (const prop of STYLE_PROPERTIES) {
    const kebabProp = toKebabCase(prop);
    const value = computed.getPropertyValue(kebabProp);
    const defaultValue = DEFAULT_STYLES[prop];

    if (value && value !== defaultValue && value !== '') {
      (diff as Record<string, string>)[prop] = value;
    }
  }

  const tailwindClasses = extractTailwindClasses(element);
  if (tailwindClasses.length > 0) {
    diff.tailwindClasses = tailwindClasses;
  }

  return diff;
}

/**
 * Get a simplified style summary for display.
 */
export function summarizeStyles(diff: ComputedStyleDiff): string {
  const parts: string[] = [];

  if (diff.display && diff.display !== 'block') {
    parts.push(`display: ${diff.display}`);
  }
  if (diff.backgroundColor && diff.backgroundColor !== 'rgba(0, 0, 0, 0)') {
    parts.push(`bg: ${diff.backgroundColor}`);
  }
  if (diff.color) {
    parts.push(`color: ${diff.color}`);
  }
  if (diff.fontSize && diff.fontSize !== '16px') {
    parts.push(`font-size: ${diff.fontSize}`);
  }

  return parts.join(', ') || 'default styles';
}
