/**
 * Selector strategy implementations.
 * Strategies are tried in priority order to find the best identifier.
 */

import type { SelectorResult, SelectorStrategy } from '@souple/shared';
import { getFiberFromElement } from '../fiber/extract.js';
import { getCssPath } from '../utils/dom.js';
import { getAccessibleName, getImplicitRole } from './aria.js';
import { getTestId } from './testid.js';
import { getFormContext, getNearestHeading, getTextFingerprint } from './text.js';

export interface SelectorStrategyConfig {
  name: SelectorStrategy;
  priority: number;
  extract: (element: HTMLElement) => SelectorResult | null;
  describe: (value: string) => string;
}

export const SELECTOR_STRATEGIES: SelectorStrategyConfig[] = [
  {
    name: 'testid',
    priority: 100,
    extract: (el) => {
      const testId = getTestId(el);
      return testId ? { value: testId, specificity: 1.0 } : null;
    },
    describe: (value) => `element with test ID "${value}"`,
  },

  {
    name: 'aria-role',
    priority: 90,
    extract: (el) => {
      const role = el.getAttribute('role') ?? getImplicitRole(el);
      const name = getAccessibleName(el);
      if (role && name) {
        return {
          value: `${role}:${name}`,
          specificity: 0.95,
        };
      }
      return null;
    },
    describe: (value) => {
      const [role, name] = value.split(':');
      return `${role} named "${name}"`;
    },
  },

  {
    name: 'aria-label',
    priority: 85,
    extract: (el) => {
      const label = el.getAttribute('aria-label');
      return label ? { value: label, specificity: 0.9 } : null;
    },
    describe: (value) => `element labeled "${value}"`,
  },

  {
    name: 'component',
    priority: 80,
    extract: (el) => {
      const fiber = getFiberFromElement(el);
      const typeName = fiber?.type;
      if (typeof typeName === 'object' && typeName !== null && 'name' in typeName) {
        const name = (typeName as { name?: string }).name;
        if (name) {
          return { value: name, specificity: 0.85 };
        }
      }
      return null;
    },
    describe: (value) => `<${value}> component`,
  },

  {
    name: 'text',
    priority: 70,
    extract: (el) => {
      const text = getTextFingerprint(el);
      if (text) {
        return { value: text, specificity: 0.8 };
      }
      return null;
    },
    describe: (value) => `element containing "${value}"`,
  },

  {
    name: 'semantic',
    priority: 60,
    extract: (el) => {
      const tag = el.tagName.toLowerCase();
      const semanticTags = [
        'button',
        'nav',
        'header',
        'footer',
        'main',
        'article',
        'section',
        'aside',
        'form',
        'input',
      ];
      if (semanticTags.includes(tag)) {
        const context = getNearestHeading(el) ?? getFormContext(el);
        return {
          value: context ? `${tag}:${context}` : tag,
          specificity: 0.7,
        };
      }
      return null;
    },
    describe: (value) => {
      const [tag, context] = value.split(':');
      return context ? `${tag} in "${context}" section` : `${tag} element`;
    },
  },

  {
    name: 'id',
    priority: 50,
    extract: (el) => {
      const id = el.id;
      if (id && !id.match(/^:r[0-9]+:|^[a-f0-9-]{36}$/)) {
        return { value: id, specificity: 0.6 };
      }
      return null;
    },
    describe: (value) => `element with ID "${value}"`,
  },

  {
    name: 'css',
    priority: 10,
    extract: (el) => {
      return { value: getCssPath(el), specificity: 0.3 };
    },
    describe: (value) => `element at ${value}`,
  },
];
