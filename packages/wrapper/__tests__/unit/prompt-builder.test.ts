/**
 * Tests for PromptBuilder.
 * Tests schema validation, natural language conversion, constraints, and edge cases.
 */

import type { CaptureContext } from '@souple/shared';
import { describe, expect, it } from 'vitest';
import { PromptBuilder } from '../../src/prompt/builder.js';

describe('PromptBuilder', () => {
  const builder = new PromptBuilder();

  const createMockContext = (overrides: Partial<CaptureContext> = {}): CaptureContext => ({
    selector: {
      primary: { strategy: 'testid', value: 'submit-button', specificity: 1.0 },
      fallbacks: [],
      cssSelector: 'button.submit',
      confidence: 0.95,
      description: 'button with test ID "submit-button"',
    },
    element: {
      tagName: 'button',
      classNames: ['bg-blue-500', 'text-white', 'px-4', 'py-2'],
      attributes: {},
      boundingRect: { x: 100, y: 200, width: 120, height: 40 },
      textContent: 'Submit Form',
    },
    styles: {
      backgroundColor: 'rgb(59, 130, 246)',
      color: 'rgb(255, 255, 255)',
      fontSize: '16px',
      fontWeight: '600',
      padding: '8px 16px',
      tailwindClasses: ['bg-blue-500', 'text-white', 'px-4', 'py-2', 'rounded'],
    },
    domSnippet: '<button class="bg-blue-500 text-white px-4 py-2 rounded">Submit Form</button>',
    component: {
      name: 'SubmitButton',
      ownerChain: ['Form', 'LoginPage'],
    },
    instruction: 'Change the button color to red',
    candidates: [
      {
        file: '/project/src/components/Button.tsx',
        relativePath: 'src/components/Button.tsx',
        line: 10,
        matchedName: 'SubmitButton',
        snippet: 'export function SubmitButton() {',
        score: 0.98,
        source: 'ast',
        scoreBreakdown: {
          selectorMatch: 1.0,
          classIntersection: 0.8,
          componentMatch: 1.0,
          pathHeuristic: 0.8,
          textMatch: 0.7,
        },
      },
      {
        file: '/project/src/pages/Login.tsx',
        relativePath: 'src/pages/Login.tsx',
        line: 25,
        matchedName: 'LoginPage',
        snippet: '<SubmitButton />',
        score: 0.75,
        source: 'ripgrep',
        scoreBreakdown: {
          selectorMatch: 0,
          classIntersection: 0.5,
          componentMatch: 0.7,
          pathHeuristic: 0.6,
          textMatch: 0.8,
        },
      },
      {
        file: '/project/src/components/Form.tsx',
        relativePath: 'src/components/Form.tsx',
        line: 15,
        matchedName: 'Form',
        snippet: 'export function Form() {',
        score: 0.65,
        source: 'ast',
        scoreBreakdown: {
          selectorMatch: 0,
          classIntersection: 0.3,
          componentMatch: 0.9,
          pathHeuristic: 0.7,
          textMatch: 0.5,
        },
      },
      {
        file: '/project/src/utils/helpers.ts',
        relativePath: 'src/utils/helpers.ts',
        line: 5,
        matchedName: 'formatButton',
        snippet: 'export function formatButton() {',
        score: 0.45,
        source: 'ripgrep',
        scoreBreakdown: {
          selectorMatch: 0,
          classIntersection: 0.2,
          componentMatch: 0.3,
          pathHeuristic: 0.4,
          textMatch: 0.6,
        },
      },
    ],
    capturedAt: '2024-01-15T10:30:00.000Z',
    ...overrides,
  });

  describe('structured prompt schema', () => {
    it('should generate structured prompt with correct schema', () => {
      const context = createMockContext();
      const prompt = builder.build(context);

      expect(prompt.schema).toBe('souple-v1');
    });

    it('should include element information', () => {
      const context = createMockContext();
      const prompt = builder.build(context);

      expect(prompt.element).toBeDefined();
      expect(prompt.element.selector).toBe('button with test ID "submit-button"');
      expect(prompt.element.tagName).toBe('button');
      expect(prompt.element.description).toContain('button with test ID "submit-button"');
    });

    it('should include component information', () => {
      const context = createMockContext();
      const prompt = builder.build(context);

      expect(prompt.component).toBeDefined();
      expect(prompt.component?.name).toBe('SubmitButton');
      expect(prompt.component?.ownerChain).toEqual(['Form', 'LoginPage']);
    });

    it('should include instruction', () => {
      const context = createMockContext();
      const prompt = builder.build(context);

      expect(prompt.instruction).toBe('Change the button color to red');
    });

    it('should include top 3 files only', () => {
      const context = createMockContext();
      const prompt = builder.build(context);

      expect(prompt.files).toHaveLength(3);
      expect(prompt.files[0].path).toBe('src/components/Button.tsx');
      expect(prompt.files[1].path).toBe('src/pages/Login.tsx');
      expect(prompt.files[2].path).toBe('src/components/Form.tsx');
    });

    it('should include file confidence as percentage', () => {
      const context = createMockContext();
      const prompt = builder.build(context);

      expect(prompt.files[0].confidence).toBe(98); // 0.98 * 100
      expect(prompt.files[1].confidence).toBe(75); // 0.75 * 100
      expect(prompt.files[2].confidence).toBe(65); // 0.65 * 100
    });

    it('should include constraints', () => {
      const context = createMockContext();
      const prompt = builder.build(context);

      expect(prompt.constraints).toBeDefined();
      expect(Array.isArray(prompt.constraints)).toBe(true);
      expect(prompt.constraints.length).toBeGreaterThan(0);
    });

    it('should include tailwind classes', () => {
      const context = createMockContext();
      const prompt = builder.build(context);

      expect(prompt.element.tailwindClasses).toBeDefined();
      expect(prompt.element.tailwindClasses).toEqual([
        'bg-blue-500',
        'text-white',
        'px-4',
        'py-2',
        'rounded',
      ]);
    });

    it('should include relevant styles', () => {
      const context = createMockContext();
      const prompt = builder.build(context);

      expect(prompt.element.styles).toBeDefined();
      expect(prompt.element.styles.backgroundColor).toBe('rgb(59, 130, 246)');
      expect(prompt.element.styles.color).toBe('rgb(255, 255, 255)');
      expect(prompt.element.styles.fontSize).toBe('16px');
    });
  });

  describe('natural language conversion', () => {
    it('should generate valid markdown', () => {
      const context = createMockContext();
      const prompt = builder.build(context);
      const natural = builder.toNaturalLanguage(prompt);

      expect(natural).toBeTruthy();
      expect(typeof natural).toBe('string');
      expect(natural.length).toBeGreaterThan(0);
    });

    it('should include all required sections', () => {
      const context = createMockContext();
      const prompt = builder.build(context);
      const natural = builder.toNaturalLanguage(prompt);

      expect(natural).toContain('## Task');
      expect(natural).toContain('## Target Element');
      expect(natural).toContain('## Likely Source Files');
      expect(natural).toContain('## Constraints');
    });

    it('should include instruction in Task section', () => {
      const context = createMockContext();
      const prompt = builder.build(context);
      const natural = builder.toNaturalLanguage(prompt);

      expect(natural).toContain('Change the button color to red');
    });

    it('should include selector in Target Element', () => {
      const context = createMockContext();
      const prompt = builder.build(context);
      const natural = builder.toNaturalLanguage(prompt);

      expect(natural).toContain('**Selector:**');
      expect(natural).toContain('button with test ID "submit-button"');
    });

    it('should include component name', () => {
      const context = createMockContext();
      const prompt = builder.build(context);
      const natural = builder.toNaturalLanguage(prompt);

      expect(natural).toContain('**Component:**');
      expect(natural).toContain('<SubmitButton>');
    });

    it('should include parent component chain', () => {
      const context = createMockContext();
      const prompt = builder.build(context);
      const natural = builder.toNaturalLanguage(prompt);

      expect(natural).toContain('**Parent Components:**');
      expect(natural).toContain('Form > LoginPage');
    });

    it('should include styling section with tailwind classes', () => {
      const context = createMockContext();
      const prompt = builder.build(context);
      const natural = builder.toNaturalLanguage(prompt);

      expect(natural).toContain('## Current Styling');
      expect(natural).toContain('```css');
      expect(natural).toContain('bg-blue-500 text-white px-4 py-2 rounded');
      expect(natural).toContain('```');
    });

    it('should list source files with confidence', () => {
      const context = createMockContext();
      const prompt = builder.build(context);
      const natural = builder.toNaturalLanguage(prompt);

      expect(natural).toContain('src/components/Button.tsx:10 (98% confidence)');
      expect(natural).toContain('src/pages/Login.tsx:25 (75% confidence)');
      expect(natural).toContain('src/components/Form.tsx:15 (65% confidence)');
    });

    it('should list all constraints', () => {
      const context = createMockContext();
      const prompt = builder.build(context);
      const natural = builder.toNaturalLanguage(prompt);

      expect(natural).toContain('Only edit files under src/');
      expect(natural).toContain('Prefer Tailwind utilities over custom CSS');
    });
  });

  describe('constraints generation', () => {
    it('should include base constraints', () => {
      const context = createMockContext();
      const prompt = builder.build(context);

      expect(prompt.constraints).toContain('Only edit files under src/');
      expect(prompt.constraints).toContain('Prefer Tailwind utilities over custom CSS');
    });

    it('should include tailwind pattern constraint when classes present', () => {
      const context = createMockContext();
      const prompt = builder.build(context);

      expect(prompt.constraints).toContain('Maintain existing Tailwind class patterns');
    });

    it('should include component scope constraint', () => {
      const context = createMockContext();
      const prompt = builder.build(context);

      expect(prompt.constraints).toContain('Keep changes within <SubmitButton> component');
    });

    it('should not include tailwind constraint when no classes', () => {
      const context = createMockContext({
        styles: {
          tailwindClasses: [],
        },
      });
      const prompt = builder.build(context);

      expect(prompt.constraints).not.toContain('Maintain existing Tailwind class patterns');
    });

    it('should not include component constraint when no component', () => {
      const context = createMockContext({
        component: undefined,
      });
      const prompt = builder.build(context);

      const componentConstraint = prompt.constraints.find((c) => c.includes('Keep changes within'));
      expect(componentConstraint).toBeUndefined();
    });
  });

  describe('edge cases - missing fields', () => {
    it('should handle missing component', () => {
      const context = createMockContext({
        component: undefined,
      });
      const prompt = builder.build(context);

      expect(prompt.component).toBeUndefined();
    });

    it('should handle missing tailwind classes', () => {
      const context = createMockContext({
        styles: {
          tailwindClasses: undefined,
        },
      });
      const prompt = builder.build(context);

      expect(prompt.element.tailwindClasses).toBeUndefined();
    });

    it('should handle empty owner chain', () => {
      const context = createMockContext({
        component: {
          name: 'Button',
          ownerChain: [],
        },
      });
      const prompt = builder.build(context);
      const natural = builder.toNaturalLanguage(prompt);

      expect(prompt.component?.ownerChain).toEqual([]);
      expect(natural).not.toContain('**Parent Components:**');
    });

    it('should handle missing text content', () => {
      const context = createMockContext({
        element: {
          tagName: 'div',
          classNames: [],
          attributes: {},
          boundingRect: { x: 0, y: 0, width: 100, height: 100 },
          textContent: undefined,
        },
      });
      const prompt = builder.build(context);

      expect(prompt.element.description).not.toContain('containing');
    });

    it('should handle fewer than 3 candidates', () => {
      const context = createMockContext({
        candidates: [
          {
            file: '/project/src/Button.tsx',
            relativePath: 'src/Button.tsx',
            line: 10,
            matchedName: 'Button',
            snippet: 'code',
            score: 0.9,
            source: 'ast',
            scoreBreakdown: {
              selectorMatch: 1.0,
              classIntersection: 0,
              componentMatch: 0,
              pathHeuristic: 0,
              textMatch: 0,
            },
          },
        ],
      });
      const prompt = builder.build(context);

      expect(prompt.files).toHaveLength(1);
    });

    it('should handle zero candidates', () => {
      const context = createMockContext({
        candidates: [],
      });
      const prompt = builder.build(context);

      expect(prompt.files).toHaveLength(0);
    });
  });

  describe('text truncation', () => {
    it('should truncate long text content to 50 chars', () => {
      const longText = 'A'.repeat(100);
      const context = createMockContext({
        element: {
          tagName: 'button',
          classNames: [],
          attributes: {},
          boundingRect: { x: 0, y: 0, width: 100, height: 40 },
          textContent: longText,
        },
      });
      const prompt = builder.build(context);

      expect(prompt.element.description).toContain('containing');
      const extractedText = prompt.element.description.split('containing "')[1]?.split('"')[0];
      expect(extractedText?.length).toBeLessThanOrEqual(50);
    });

    it('should not truncate short text content', () => {
      const context = createMockContext({
        element: {
          tagName: 'button',
          classNames: [],
          attributes: {},
          boundingRect: { x: 0, y: 0, width: 100, height: 40 },
          textContent: 'Submit',
        },
      });
      const prompt = builder.build(context);

      expect(prompt.element.description).toContain('containing "Submit"');
    });
  });

  describe('confidence rounding', () => {
    it('should round confidence to nearest integer', () => {
      const context = createMockContext({
        candidates: [
          {
            file: '/project/src/Button.tsx',
            relativePath: 'src/Button.tsx',
            line: 10,
            matchedName: 'Button',
            snippet: 'code',
            score: 0.876,
            source: 'ast',
            scoreBreakdown: {
              selectorMatch: 1.0,
              classIntersection: 0,
              componentMatch: 0,
              pathHeuristic: 0,
              textMatch: 0,
            },
          },
        ],
      });
      const prompt = builder.build(context);

      expect(prompt.files[0].confidence).toBe(88); // Math.round(0.876 * 100)
    });

    it('should handle 0 confidence', () => {
      const context = createMockContext({
        candidates: [
          {
            file: '/project/src/Button.tsx',
            relativePath: 'src/Button.tsx',
            line: 10,
            matchedName: 'Button',
            snippet: 'code',
            score: 0,
            source: 'ast',
            scoreBreakdown: {
              selectorMatch: 0,
              classIntersection: 0,
              componentMatch: 0,
              pathHeuristic: 0,
              textMatch: 0,
            },
          },
        ],
      });
      const prompt = builder.build(context);

      expect(prompt.files[0].confidence).toBe(0);
    });

    it('should handle 1.0 confidence', () => {
      const context = createMockContext({
        candidates: [
          {
            file: '/project/src/Button.tsx',
            relativePath: 'src/Button.tsx',
            line: 10,
            matchedName: 'Button',
            snippet: 'code',
            score: 1.0,
            source: 'fiber',
            scoreBreakdown: {
              selectorMatch: 1.0,
              classIntersection: 0,
              componentMatch: 1.0,
              pathHeuristic: 0,
              textMatch: 0,
            },
          },
        ],
      });
      const prompt = builder.build(context);

      expect(prompt.files[0].confidence).toBe(100);
    });
  });

  describe('XSS prevention', () => {
    it('should handle malicious instruction text', () => {
      const context = createMockContext({
        instruction: '<script>alert("xss")</script>Change color',
      });
      const prompt = builder.build(context);
      const natural = builder.toNaturalLanguage(prompt);

      // Markdown should not execute scripts
      expect(prompt.instruction).toContain('<script>');
      expect(natural).toContain('<script>');
    });

    it('should handle markdown injection attempts', () => {
      const context = createMockContext({
        instruction: '# Fake Heading\n## Fake Section\nChange color',
      });
      const prompt = builder.build(context);
      const natural = builder.toNaturalLanguage(prompt);

      // The fake headers should be part of the instruction, not rendered as actual headers
      expect(prompt.instruction).toContain('# Fake Heading');
      expect(natural).toContain('# Fake Heading');
    });

    it('should handle special characters in selector description', () => {
      const context = createMockContext({
        selector: {
          primary: { strategy: 'text', value: '<>"&', specificity: 0.8 },
          fallbacks: [],
          cssSelector: 'div',
          confidence: 0.8,
          description: 'element with text <>"&',
        },
      });
      const prompt = builder.build(context);
      const natural = builder.toNaturalLanguage(prompt);

      expect(prompt.element.selector).toContain('<>"&');
      expect(natural).toContain('<>"&');
    });
  });

  describe('toJson', () => {
    it('should convert to valid JSON string', () => {
      const context = createMockContext();
      const prompt = builder.build(context);
      const json = builder.toJson(prompt);

      expect(() => JSON.parse(json)).not.toThrow();
    });

    it('should pretty-print JSON', () => {
      const context = createMockContext();
      const prompt = builder.build(context);
      const json = builder.toJson(prompt);

      expect(json).toContain('\n');
      expect(json).toContain('  ');
    });

    it('should include all prompt fields', () => {
      const context = createMockContext();
      const prompt = builder.build(context);
      const json = builder.toJson(prompt);
      const parsed = JSON.parse(json);

      expect(parsed.schema).toBe('souple-v1');
      expect(parsed.element).toBeDefined();
      expect(parsed.instruction).toBeDefined();
      expect(parsed.files).toBeDefined();
      expect(parsed.constraints).toBeDefined();
    });
  });

  describe('element description building', () => {
    it('should combine selector and text content', () => {
      const context = createMockContext();
      const prompt = builder.build(context);

      expect(prompt.element.description).toContain('button with test ID "submit-button"');
      expect(prompt.element.description).toContain('containing "Submit Form"');
    });

    it('should only include selector when no text content', () => {
      const context = createMockContext({
        element: {
          tagName: 'div',
          classNames: [],
          attributes: {},
          boundingRect: { x: 0, y: 0, width: 100, height: 100 },
          textContent: undefined,
        },
      });
      const prompt = builder.build(context);

      expect(prompt.element.description).toBe('button with test ID "submit-button"');
      expect(prompt.element.description).not.toContain('containing');
    });
  });

  describe('relevant styles extraction', () => {
    it('should only include design-relevant styles', () => {
      const context = createMockContext({
        styles: {
          backgroundColor: 'red',
          color: 'white',
          fontSize: '14px',
          display: 'flex',
          position: 'relative',
        },
      });
      const prompt = builder.build(context);

      // Should include design styles
      expect(prompt.element.styles.backgroundColor).toBe('red');
      expect(prompt.element.styles.color).toBe('white');
      expect(prompt.element.styles.fontSize).toBe('14px');

      // Should not include layout/positioning styles
      expect(prompt.element.styles.display).toBeUndefined();
      expect(prompt.element.styles.position).toBeUndefined();
    });

    it('should filter out empty style values', () => {
      const context = createMockContext({
        styles: {
          backgroundColor: '',
          color: 'white',
          fontSize: undefined,
        },
      });
      const prompt = builder.build(context);

      expect(prompt.element.styles.backgroundColor).toBeUndefined();
      expect(prompt.element.styles.color).toBe('white');
      expect(prompt.element.styles.fontSize).toBeUndefined();
    });
  });
});
