/**
 * ARIA utilities for accessible name and role extraction.
 * Follows the ARIA Accessible Name Computation specification.
 */

const IMPLICIT_ROLES: Record<string, string> = {
  'a[href]': 'link',
  button: 'button',
  'input[type="checkbox"]': 'checkbox',
  'input[type="radio"]': 'radio',
  'input[type="text"]': 'textbox',
  'input[type="email"]': 'textbox',
  'input[type="password"]': 'textbox',
  'input[type="search"]': 'searchbox',
  select: 'combobox',
  textarea: 'textbox',
  'img[alt]': 'img',
  nav: 'navigation',
  main: 'main',
  header: 'banner',
  footer: 'contentinfo',
  aside: 'complementary',
  form: 'form',
  ul: 'list',
  ol: 'list',
  li: 'listitem',
  table: 'table',
  th: 'columnheader',
  td: 'cell',
};

/**
 * Gets the implicit ARIA role for an element based on its tag and attributes.
 */
export function getImplicitRole(element: HTMLElement): string | null {
  for (const [selector, role] of Object.entries(IMPLICIT_ROLES)) {
    if (element.matches(selector)) {
      return role;
    }
  }
  return null;
}

/**
 * Computes the accessible name for an element following the ARIA specification.
 * Priority order: aria-labelledby > aria-label > associated label > title > inner text
 */
export function getAccessibleName(element: HTMLElement): string | null {
  const labelledBy = element.getAttribute('aria-labelledby');
  if (labelledBy) {
    const labels = labelledBy
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent)
      .filter(Boolean);
    if (labels.length) return labels.join(' ').trim();
  }

  const ariaLabel = element.getAttribute('aria-label');
  if (ariaLabel) return ariaLabel.trim();

  if (element.id) {
    const label = document.querySelector(`label[for="${element.id}"]`);
    if (label?.textContent) return label.textContent.trim();
  }

  const title = element.getAttribute('title');
  if (title) return title.trim();

  if (['button', 'a'].includes(element.tagName.toLowerCase())) {
    const text = getVisibleTextContent(element);
    if (text) return text;
  }

  if (element.tagName === 'IMG') {
    const alt = element.getAttribute('alt');
    if (alt) return alt.trim();
  }

  const placeholder = element.getAttribute('placeholder');
  if (placeholder) return placeholder.trim();

  return null;
}

/**
 * Gets the visible text content of an element, excluding hidden elements.
 */
export function getVisibleTextContent(element: HTMLElement): string | null {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;

      const style = getComputedStyle(parent);
      if (style.display === 'none' || style.visibility === 'hidden') {
        return NodeFilter.FILTER_REJECT;
      }

      if (parent.hasAttribute('aria-hidden')) {
        return NodeFilter.FILTER_REJECT;
      }

      return NodeFilter.FILTER_ACCEPT;
    },
  });

  const texts: string[] = [];
  let node: Node | null = walker.nextNode();

  while (node) {
    const text = node.textContent?.trim();
    if (text) texts.push(text);
    node = walker.nextNode();
  }

  const combined = texts.join(' ').trim();
  return combined || null;
}
