/**
 * DOM serialization for capture context.
 */

export interface SerializeOptions {
  maxDepth: number;
  maxChildren?: number;
  excludeClasses?: string[];
}

const DEFAULT_OPTIONS: SerializeOptions = {
  maxDepth: 3,
  maxChildren: 10,
  excludeClasses: ['souple-overlay', 'souple-inspector'],
};

/**
 * Serialize an element to a trimmed HTML snippet.
 */
export function serializeDomSnippet(
  element: HTMLElement,
  options: Partial<SerializeOptions> = {}
): string {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  return serializeElement(element, 0, opts);
}

function serializeElement(element: HTMLElement, depth: number, options: SerializeOptions): string {
  if (depth > options.maxDepth) {
    return '<!-- ... -->';
  }

  if (shouldExcludeElement(element, options.excludeClasses ?? [])) {
    return '';
  }

  const tagName = element.tagName.toLowerCase();
  const attrs = serializeAttributes(element);
  const openTag = attrs ? `<${tagName} ${attrs}>` : `<${tagName}>`;

  if (isVoidElement(tagName)) {
    return openTag.replace('>', ' />');
  }

  const children = Array.from(element.children) as HTMLElement[];
  const textContent = getDirectTextContent(element);

  if (children.length === 0) {
    const content = textContent.slice(0, 100);
    return `${openTag}${content}</${tagName}>`;
  }

  const childLimit = options.maxChildren ?? 10;
  const serializedChildren = children
    .slice(0, childLimit)
    .map((child) => serializeElement(child, depth + 1, options))
    .filter(Boolean)
    .join('\n');

  const suffix = children.length > childLimit ? '\n<!-- ... more children -->' : '';

  return `${openTag}\n${serializedChildren}${suffix}\n</${tagName}>`;
}

function serializeAttributes(element: HTMLElement): string {
  const attrs: string[] = [];
  const importantAttrs = [
    'id',
    'class',
    'data-testid',
    'data-test-id',
    'data-cy',
    'aria-label',
    'aria-labelledby',
    'role',
    'type',
    'name',
    'href',
    'src',
    'alt',
    'placeholder',
    'value',
    'disabled',
    'checked',
  ];

  for (const name of importantAttrs) {
    const value = element.getAttribute(name);
    if (value !== null && value !== '') {
      const truncated = value.length > 100 ? `${value.slice(0, 100)}...` : value;
      attrs.push(`${name}="${escapeAttr(truncated)}"`);
    }
  }

  return attrs.join(' ');
}

function escapeAttr(value: string): string {
  return value.replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function shouldExcludeElement(element: HTMLElement, excludeClasses: string[]): boolean {
  for (const cls of excludeClasses) {
    if (element.classList.contains(cls)) {
      return true;
    }
  }

  if (element.tagName === 'SCRIPT' || element.tagName === 'STYLE') {
    return true;
  }

  return false;
}

function isVoidElement(tagName: string): boolean {
  const voidElements = [
    'area',
    'base',
    'br',
    'col',
    'embed',
    'hr',
    'img',
    'input',
    'link',
    'meta',
    'param',
    'source',
    'track',
    'wbr',
  ];
  return voidElements.includes(tagName);
}

function getDirectTextContent(element: HTMLElement): string {
  let text = '';

  for (const node of element.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      text += node.textContent ?? '';
    }
  }

  return text.trim();
}
