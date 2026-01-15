/**
 * Test ID extraction utilities.
 * Supports multiple test ID attribute conventions.
 */

const TEST_ID_ATTRIBUTES = ['data-testid', 'data-test-id', 'data-cy', 'data-test'] as const;

/**
 * Extracts the test ID from an element, checking multiple attribute conventions.
 */
export function getTestId(element: HTMLElement): string | null {
  for (const attr of TEST_ID_ATTRIBUTES) {
    const value = element.getAttribute(attr);
    if (value) return value;
  }
  return null;
}

/**
 * Checks if an element has any test ID attribute.
 */
export function hasTestId(element: HTMLElement): boolean {
  return getTestId(element) !== null;
}

/**
 * Finds an element by test ID within a root element.
 */
export function findByTestId(testId: string, root: Element = document.body): HTMLElement | null {
  for (const attr of TEST_ID_ATTRIBUTES) {
    const element = root.querySelector(`[${attr}="${testId}"]`);
    if (element instanceof HTMLElement) return element;
  }
  return null;
}
