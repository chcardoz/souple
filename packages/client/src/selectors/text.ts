/**
 * Text content fingerprinting for element identification.
 */

import { getVisibleTextContent } from './aria.js';

const MIN_TEXT_LENGTH = 3;
const MAX_TEXT_LENGTH = 50;

/**
 * Generates a text fingerprint for an element.
 * Returns null if text is too short or too long.
 */
export function getTextFingerprint(element: HTMLElement): string | null {
  const text = getVisibleTextContent(element);
  if (!text) return null;

  const trimmed = text.trim();
  if (trimmed.length < MIN_TEXT_LENGTH || trimmed.length > MAX_TEXT_LENGTH) {
    return null;
  }

  return trimmed;
}

/**
 * Gets the nearest heading text for context.
 */
export function getNearestHeading(element: HTMLElement): string | null {
  const headings = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
  let current: Element | null = element;

  while (current && current !== document.body) {
    const headingText = findHeadingInElement(current, headings);
    if (headingText) return headingText;

    const siblingHeading = findHeadingInSibling(current, headings);
    if (siblingHeading) return siblingHeading;

    current = current.parentElement;
  }

  return null;
}

/**
 * Find heading text within an element's descendants.
 */
function findHeadingInElement(element: Element, headings: string[]): string | null {
  for (const heading of headings) {
    const h = element.querySelector(heading);
    if (h?.textContent) {
      return h.textContent.trim().slice(0, 30);
    }
  }
  return null;
}

/**
 * Find heading text in the previous sibling element.
 */
function findHeadingInSibling(element: Element, headings: string[]): string | null {
  const prevSibling = element.previousElementSibling;
  if (!prevSibling) return null;

  for (const heading of headings) {
    if (prevSibling.matches(heading) && prevSibling.textContent) {
      return prevSibling.textContent.trim().slice(0, 30);
    }
  }
  return null;
}

/**
 * Gets form context for an element (form name or legend).
 */
export function getFormContext(element: HTMLElement): string | null {
  const form = element.closest('form');
  if (!form) return null;

  const ariaLabel = form.getAttribute('aria-label');
  if (ariaLabel) return ariaLabel.trim().slice(0, 30);

  const legend = form.querySelector('legend');
  if (legend?.textContent) {
    return legend.textContent.trim().slice(0, 30);
  }

  const name = form.getAttribute('name');
  if (name) return name;

  return null;
}
