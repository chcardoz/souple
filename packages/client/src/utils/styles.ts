/**
 * Style detection and Tailwind utilities.
 */

const TAILWIND_PATTERNS = [
  /^(bg|text|border|rounded|shadow|p|m|px|py|mx|my|w|h|flex|grid|gap)-/,
  /^(items|justify|self|place)-/,
  /^(font|leading|tracking)-/,
  /^(hidden|block|inline|flex|grid|table|contents)$/,
  /^(relative|absolute|fixed|sticky|static)$/,
  /^(hover|focus|active|disabled|group-hover|peer):/,
  /^(sm|md|lg|xl|2xl):/,
  /^(dark|light):/,
  /^(overflow|whitespace|break)-/,
  /^(z|order|col|row|span)-/,
  /^(opacity|scale|rotate|translate|skew)-/,
  /^(transition|duration|ease|delay)-/,
  /^(cursor|pointer-events|select)-/,
  /^(sr-only|not-sr-only)$/,
  /^(ring|outline)-/,
  /^(divide|space)-/,
  /^(aspect|object)-/,
  /^(list|decoration)-/,
  /^(accent|caret)-/,
  /^(scroll|snap)-/,
  /^(touch|will-change)-/,
  /^(fill|stroke)-/,
];

/**
 * Check if a class name is a Tailwind utility class.
 */
export function isTailwindClass(className: string): boolean {
  return TAILWIND_PATTERNS.some((pattern) => pattern.test(className));
}

/**
 * Extract Tailwind classes from an element's class list.
 */
export function extractTailwindClasses(element: HTMLElement): string[] {
  return [...element.classList].filter(isTailwindClass);
}

/**
 * Categorize Tailwind classes by type for better organization.
 */
export function categorizeTailwindClasses(classes: string[]): Record<string, string[]> {
  const categories: Record<string, string[]> = {
    layout: [],
    spacing: [],
    sizing: [],
    typography: [],
    colors: [],
    borders: [],
    effects: [],
    interactivity: [],
    responsive: [],
    other: [],
  };

  for (const cls of classes) {
    const category = getCategoryForClass(cls);
    categories[category].push(cls);
  }

  return categories;
}

/**
 * Determine the category for a Tailwind class.
 */
function getCategoryForClass(cls: string): string {
  if (/^(flex|grid|block|inline|hidden|contents|table)/.test(cls)) {
    return 'layout';
  }
  if (/^(p|m|px|py|mx|my|gap|space)-/.test(cls)) {
    return 'spacing';
  }
  if (/^(w|h|min|max|aspect)-/.test(cls)) {
    return 'sizing';
  }
  if (/^(font|text|leading|tracking|whitespace)-/.test(cls)) {
    return 'typography';
  }
  if (/^(bg|text|border|ring|outline|accent|caret)-/.test(cls)) {
    return 'colors';
  }
  if (/^(border|rounded|divide)-/.test(cls)) {
    return 'borders';
  }
  if (/^(shadow|opacity|blur|brightness|contrast)-/.test(cls)) {
    return 'effects';
  }
  if (/^(cursor|pointer|select|touch)-/.test(cls)) {
    return 'interactivity';
  }
  if (/^(sm|md|lg|xl|2xl):/.test(cls)) {
    return 'responsive';
  }
  return 'other';
}

/**
 * Detect if the page is using Tailwind CSS.
 */
export function detectTailwindUsage(): boolean {
  const stylesheets = document.styleSheets;

  for (let i = 0; i < stylesheets.length; i++) {
    try {
      const sheet = stylesheets[i];
      if (sheet.href?.includes('tailwind')) {
        return true;
      }

      const rules = sheet.cssRules;
      for (let j = 0; j < Math.min(rules.length, 100); j++) {
        const rule = rules[j];
        if (rule instanceof CSSStyleRule) {
          if (/^\.(bg|text|flex|grid|p|m|w|h)-/.test(rule.selectorText)) {
            return true;
          }
        }
      }
    } catch {}
  }

  return false;
}
