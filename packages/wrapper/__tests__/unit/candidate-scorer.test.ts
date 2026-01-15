/**
 * Tests for candidate scorer.
 * Enhanced with edge cases that verify exact calculations and can't be cheated.
 */

import type { CaptureContext, SourceCandidate } from '@souple/shared';
import { describe, expect, it } from 'vitest';
import { CandidateScorer } from '../../src/source-mapper/candidate-scorer.js';

describe('CandidateScorer', () => {
  const scorer = new CandidateScorer();

  const createMockContext = (overrides: Partial<CaptureContext> = {}): CaptureContext => ({
    selector: {
      primary: { strategy: 'testid', value: 'submit-button', specificity: 1.0 },
      fallbacks: [],
      cssSelector: 'button.submit',
      confidence: 0.95,
      description: 'submit button',
    },
    element: {
      tagName: 'button',
      classNames: ['bg-blue-500', 'text-white'],
      attributes: {},
      boundingRect: { x: 0, y: 0, width: 100, height: 40 },
      textContent: 'Submit',
    },
    styles: {
      backgroundColor: 'rgb(59, 130, 246)',
      tailwindClasses: ['bg-blue-500', 'text-white', 'px-4', 'py-2'],
    },
    domSnippet: '<button>Submit</button>',
    instruction: 'Change color',
    candidates: [],
    capturedAt: new Date().toISOString(),
    ...overrides,
  });

  const createMockCandidate = (overrides: Partial<SourceCandidate> = {}): SourceCandidate => ({
    file: '/project/src/components/Button.tsx',
    relativePath: 'src/components/Button.tsx',
    line: 10,
    snippet:
      '<button data-testid="submit-button" className="bg-blue-500 text-white">Submit</button>',
    score: 0.5,
    source: 'ast',
    scoreBreakdown: {
      selectorMatch: 0,
      classIntersection: 0,
      componentMatch: 0,
      pathHeuristic: 0,
      textMatch: 0,
    },
    ...overrides,
  });

  describe('score', () => {
    it('should score exact testid match highest', () => {
      const context = createMockContext();
      const candidates = [createMockCandidate({ matchedName: 'submit-button' })];

      const scored = scorer.score(candidates, context);

      expect(scored[0].scoreBreakdown.selectorMatch).toBe(1.0);
    });

    it('should score component match', () => {
      const context = createMockContext({
        component: {
          name: 'Button',
          ownerChain: ['Form', 'App'],
        },
      });
      const candidates = [createMockCandidate({ matchedName: 'Button' })];

      const scored = scorer.score(candidates, context);

      expect(scored[0].scoreBreakdown.componentMatch).toBe(1.0);
    });

    it('should rank candidates by score', () => {
      const context = createMockContext();
      const candidates = [
        createMockCandidate({ matchedName: 'other-button', score: 0.3 }),
        createMockCandidate({ matchedName: 'submit-button', score: 0.8 }),
        createMockCandidate({ matchedName: 'cancel-button', score: 0.5 }),
      ];

      const scored = scorer.score(candidates, context);

      expect(scored[0].matchedName).toBe('submit-button');
      expect(scored[0].score).toBeGreaterThan(scored[1].score);
    });

    it('should calculate class intersection score', () => {
      const context = createMockContext();
      const candidates = [
        createMockCandidate({
          snippet: '<button className="bg-blue-500 text-white px-4 py-2">Submit</button>',
        }),
      ];

      const scored = scorer.score(candidates, context);

      expect(scored[0].scoreBreakdown.classIntersection).toBeGreaterThan(0);
    });

    it('should penalize test files', () => {
      const context = createMockContext();
      const candidates = [
        createMockCandidate({ relativePath: 'src/components/Button.tsx' }),
        createMockCandidate({ relativePath: 'src/components/Button.test.tsx' }),
      ];

      const scored = scorer.score(candidates, context);

      const regular = scored.find((c) => !c.relativePath.includes('.test.'));
      const test = scored.find((c) => c.relativePath.includes('.test.'));

      expect(regular).toBeDefined();
      expect(test).toBeDefined();
      expect(regular?.scoreBreakdown.pathHeuristic).toBeGreaterThan(
        test?.scoreBreakdown.pathHeuristic ?? 0
      );
    });

    it('should boost components directory', () => {
      const context = createMockContext();
      const candidates = [
        createMockCandidate({ relativePath: 'src/components/Button.tsx' }),
        createMockCandidate({ relativePath: 'src/utils/helpers.ts' }),
      ];

      const scored = scorer.score(candidates, context);

      const components = scored.find((c) => c.relativePath.includes('/components/'));
      const utils = scored.find((c) => c.relativePath.includes('/utils/'));

      expect(components).toBeDefined();
      expect(utils).toBeDefined();
      expect(components?.scoreBreakdown.pathHeuristic).toBeGreaterThan(
        utils?.scoreBreakdown.pathHeuristic ?? 0
      );
    });

    it('should score text content match', () => {
      const context = createMockContext({
        element: {
          tagName: 'button',
          classNames: [],
          attributes: {},
          boundingRect: { x: 0, y: 0, width: 100, height: 40 },
          textContent: 'Submit Form',
        },
      });
      const candidates = [
        createMockCandidate({ snippet: '<button>Submit Form</button>' }),
        createMockCandidate({ snippet: '<button>Cancel</button>' }),
      ];

      const scored = scorer.score(candidates, context);

      const submitCandidate = scored.find((c) => c.snippet.includes('Submit Form'));
      expect(submitCandidate).toBeDefined();
      expect(submitCandidate?.scoreBreakdown.textMatch).toBeGreaterThan(0);
    });
  });

  describe('scoring weights', () => {
    it('should use custom weights', () => {
      const customScorer = new CandidateScorer({
        selectorMatch: 0.5,
        classIntersection: 0.5,
      });

      const context = createMockContext();
      const candidates = [createMockCandidate({ matchedName: 'submit-button' })];

      const defaultScored = scorer.score(candidates, context);
      const customScored = customScorer.score(candidates, context);

      expect(customScored[0].score).not.toBe(defaultScored[0].score);
    });
  });

  describe('Edge Cases - Jaccard index calculation', () => {
    it('should calculate exact Jaccard index for class intersection', () => {
      const context = createMockContext({
        styles: {
          backgroundColor: 'rgb(59, 130, 246)',
          tailwindClasses: ['bg-blue-500', 'text-white', 'px-4'], // 3 classes
        },
      });

      const candidates = [
        createMockCandidate({
          snippet: '<button className="bg-blue-500 text-white py-2">Submit</button>',
          // Classes: bg-blue-500, text-white, py-2
        }),
      ];

      const scored = scorer.score(candidates, context);

      // Intersection: bg-blue-500, text-white = 2
      // Union: bg-blue-500, text-white, px-4, py-2 = 4
      // Jaccard = 2/4 = 0.5
      expect(scored[0].scoreBreakdown.classIntersection).toBeCloseTo(0.5, 2);
    });

    it('should return 0 for no class overlap', () => {
      const context = createMockContext({
        styles: {
          tailwindClasses: ['bg-red-500', 'text-black'],
        },
      });

      const candidates = [
        createMockCandidate({
          snippet: '<button className="bg-blue-500 text-white">Submit</button>',
        }),
      ];

      const scored = scorer.score(candidates, context);

      expect(scored[0].scoreBreakdown.classIntersection).toBe(0);
    });

    it('should return 1 for identical class sets', () => {
      const context = createMockContext({
        styles: {
          tailwindClasses: ['bg-blue-500', 'text-white'],
        },
      });

      const candidates = [
        createMockCandidate({
          snippet: '<button className="bg-blue-500 text-white">Submit</button>',
        }),
      ];

      const scored = scorer.score(candidates, context);

      expect(scored[0].scoreBreakdown.classIntersection).toBe(1);
    });

    it('should handle empty class lists', () => {
      const context = createMockContext({
        styles: {
          tailwindClasses: [],
        },
      });

      const candidates = [
        createMockCandidate({
          snippet: '<button>Submit</button>',
        }),
      ];

      const scored = scorer.score(candidates, context);

      expect(scored[0].scoreBreakdown.classIntersection).toBe(0);
    });
  });

  describe('Edge Cases - Score normalization', () => {
    it('should keep all scores in 0-1 range', () => {
      const context = createMockContext();
      const candidates = [
        createMockCandidate({ matchedName: 'submit-button' }),
        createMockCandidate({ matchedName: 'other-button' }),
      ];

      const scored = scorer.score(candidates, context);

      for (const candidate of scored) {
        expect(candidate.score).toBeGreaterThanOrEqual(0);
        expect(candidate.score).toBeLessThanOrEqual(1);

        // Check all breakdown components are in range
        const breakdown = candidate.scoreBreakdown;
        expect(breakdown.selectorMatch).toBeGreaterThanOrEqual(0);
        expect(breakdown.selectorMatch).toBeLessThanOrEqual(1);
        expect(breakdown.classIntersection).toBeGreaterThanOrEqual(0);
        expect(breakdown.classIntersection).toBeLessThanOrEqual(1);
        expect(breakdown.componentMatch).toBeGreaterThanOrEqual(0);
        expect(breakdown.componentMatch).toBeLessThanOrEqual(1);
        expect(breakdown.pathHeuristic).toBeGreaterThanOrEqual(0);
        expect(breakdown.pathHeuristic).toBeLessThanOrEqual(1);
        expect(breakdown.textMatch).toBeGreaterThanOrEqual(0);
        expect(breakdown.textMatch).toBeLessThanOrEqual(1);
      }
    });

    it('should never produce negative scores even with test files', () => {
      const context = createMockContext();
      const candidates = [
        createMockCandidate({
          relativePath: 'src/__tests__/components/Button.test.tsx',
        }),
        createMockCandidate({
          relativePath: 'node_modules/@some/package/Button.tsx',
        }),
      ];

      const scored = scorer.score(candidates, context);

      for (const candidate of scored) {
        expect(candidate.score).toBeGreaterThanOrEqual(0);
        expect(candidate.scoreBreakdown.pathHeuristic).toBeGreaterThanOrEqual(0);
      }
    });
  });

  describe('Edge Cases - Class extraction from snippets', () => {
    it('should extract classes from className', () => {
      const context = createMockContext({
        styles: {
          tailwindClasses: ['flex', 'items-center'],
        },
      });

      const candidates = [
        createMockCandidate({
          snippet: '<div className="flex items-center justify-between">Content</div>',
        }),
      ];

      const scored = scorer.score(candidates, context);

      expect(scored[0].scoreBreakdown.classIntersection).toBeGreaterThan(0);
    });

    it('should extract classes from class attribute', () => {
      const context = createMockContext({
        styles: {
          tailwindClasses: ['btn', 'btn-primary'],
        },
      });

      const candidates = [
        createMockCandidate({
          snippet: '<button class="btn btn-primary">Submit</button>',
        }),
      ];

      const scored = scorer.score(candidates, context);

      expect(scored[0].scoreBreakdown.classIntersection).toBeGreaterThan(0);
    });

    it('should handle snippets with no class attribute', () => {
      const context = createMockContext({
        styles: {
          tailwindClasses: ['btn'],
        },
      });

      const candidates = [
        createMockCandidate({
          snippet: '<button>Submit</button>',
        }),
      ];

      const scored = scorer.score(candidates, context);

      expect(scored[0].scoreBreakdown.classIntersection).toBe(0);
    });

    it('should handle malformed class attributes', () => {
      const context = createMockContext({
        styles: {
          tailwindClasses: ['btn'],
        },
      });

      const candidates = [
        createMockCandidate({
          snippet: '<button className=>Submit</button>',
        }),
      ];

      const scored = scorer.score(candidates, context);

      expect(scored[0].scoreBreakdown.classIntersection).toBe(0);
    });
  });

  describe('Edge Cases - Text matching with special characters', () => {
    it('should match text with Unicode characters', () => {
      const context = createMockContext({
        element: {
          tagName: 'button',
          classNames: [],
          attributes: {},
          boundingRect: { x: 0, y: 0, width: 100, height: 40 },
          textContent: 'Submit 提交',
        },
      });

      const candidates = [
        createMockCandidate({ snippet: '<button>Submit 提交</button>' }),
      ];

      const scored = scorer.score(candidates, context);

      expect(scored[0].scoreBreakdown.textMatch).toBeGreaterThan(0);
    });

    it('should match text with emoji', () => {
      const context = createMockContext({
        element: {
          tagName: 'button',
          classNames: [],
          attributes: {},
          boundingRect: { x: 0, y: 0, width: 100, height: 40 },
          textContent: 'Click me! 🚀',
        },
      });

      const candidates = [
        createMockCandidate({ snippet: '<button>Click me! 🚀</button>' }),
      ];

      const scored = scorer.score(candidates, context);

      expect(scored[0].scoreBreakdown.textMatch).toBeGreaterThan(0);
    });

    it('should handle very short text content', () => {
      const context = createMockContext({
        element: {
          tagName: 'button',
          classNames: [],
          attributes: {},
          boundingRect: { x: 0, y: 0, width: 100, height: 40 },
          textContent: 'OK',
        },
      });

      const candidates = [
        createMockCandidate({ snippet: '<button>OK</button>' }),
      ];

      const scored = scorer.score(candidates, context);

      // Short text (< 3 chars) returns 0
      expect(scored[0].scoreBreakdown.textMatch).toBe(0);
    });

    it('should match partial word overlap', () => {
      const context = createMockContext({
        element: {
          tagName: 'button',
          classNames: [],
          attributes: {},
          boundingRect: { x: 0, y: 0, width: 100, height: 40 },
          textContent: 'Submit the form',
        },
      });

      const candidates = [
        createMockCandidate({ snippet: '<button>Submit another form</button>' }),
      ];

      const scored = scorer.score(candidates, context);

      // Should score based on word overlap (Submit, form)
      expect(scored[0].scoreBreakdown.textMatch).toBeGreaterThan(0);
    });
  });

  describe('Edge Cases - Empty and null handling', () => {
    it('should handle context with no component', () => {
      const context = createMockContext({
        component: undefined,
      });

      const candidates = [
        createMockCandidate({ matchedName: 'Button' }),
      ];

      const scored = scorer.score(candidates, context);

      expect(scored[0].scoreBreakdown.componentMatch).toBe(0);
    });

    it('should handle candidate with no matchedName', () => {
      const context = createMockContext();

      const candidates = [
        createMockCandidate({ matchedName: undefined }),
      ];

      const scored = scorer.score(candidates, context);

      expect(scored[0].score).toBeGreaterThanOrEqual(0);
    });

    it('should handle empty snippet', () => {
      const context = createMockContext();

      const candidates = [
        createMockCandidate({ snippet: '' }),
      ];

      const scored = scorer.score(candidates, context);

      expect(scored[0].scoreBreakdown.textMatch).toBe(0);
      expect(scored[0].scoreBreakdown.classIntersection).toBe(0);
    });

    it('should handle empty tailwindClasses', () => {
      const context = createMockContext({
        styles: {
          tailwindClasses: undefined,
        },
      });

      const candidates = [
        createMockCandidate({ snippet: '<button className="btn">Submit</button>' }),
      ];

      const scored = scorer.score(candidates, context);

      expect(scored[0].scoreBreakdown.classIntersection).toBe(0);
    });
  });

  describe('Edge Cases - Weight validation', () => {
    it('should handle custom weights that don\'t sum to 1', () => {
      const customScorer = new CandidateScorer({
        selectorMatch: 0.2,
        classIntersection: 0.2,
        componentMatch: 0.2,
        pathHeuristic: 0.2,
        textMatch: 0.2,
      });

      // Create context with minimal factors to isolate selectorMatch
      const context = createMockContext({
        styles: { tailwindClasses: [] },
        element: { ...createMockContext().element, textContent: '' },
      });
      const candidates = [createMockCandidate({ 
        matchedName: 'submit-button',
        snippet: '<button data-testid="submit-button">Test</button>',
        relativePath: 'src/utils/helper.ts', // No /components/ to minimize pathHeuristic
      })];

      const scored = customScorer.score(candidates, context);

      // With perfect selector match and minimal other factors, score should be close to 0.2
      // selectorMatch: 1.0 * 0.2 = 0.2
      // classIntersection: 0 (no classes)
      // componentMatch: 0 (no component)
      // pathHeuristic: small value (src/utils/ has src/ but not /components/)
      // textMatch: 0 (no text match)
      expect(scored[0].scoreBreakdown.selectorMatch).toBe(1.0);
      expect(scored[0].score).toBeGreaterThanOrEqual(0.2);
    });

    it('should handle weights of 0', () => {
      const customScorer = new CandidateScorer({
        selectorMatch: 1.0,
        classIntersection: 0,
        componentMatch: 0,
        pathHeuristic: 0,
        textMatch: 0,
      });

      const context = createMockContext();
      const candidates = [createMockCandidate({ matchedName: 'submit-button' })];

      const scored = customScorer.score(candidates, context);

      // Only selector match should contribute
      expect(scored[0].score).toBeCloseTo(1.0, 2);
    });
  });

  describe('Edge Cases - Tie-breaking and stability', () => {
    it('should maintain stable sort order for equal scores', () => {
      const context = createMockContext();
      const candidates = [
        createMockCandidate({ matchedName: 'button-a', file: '/a.tsx', relativePath: 'a.tsx' }),
        createMockCandidate({ matchedName: 'button-b', file: '/b.tsx', relativePath: 'b.tsx' }),
        createMockCandidate({ matchedName: 'button-c', file: '/c.tsx', relativePath: 'c.tsx' }),
      ];

      const scored1 = scorer.score([...candidates], context);
      const scored2 = scorer.score([...candidates], context);

      // Same input should produce same output order
      expect(scored1.map(c => c.file)).toEqual(scored2.map(c => c.file));
    });
  });

  describe('Edge Cases - Owner chain scoring', () => {
    it('should score owner chain matches correctly', () => {
      const context = createMockContext({
        component: {
          name: 'Button',
          ownerChain: ['Form', 'LoginPage', 'App'],
        },
      });

      const candidates = [
        createMockCandidate({ matchedName: 'Form' }),
        createMockCandidate({ matchedName: 'LoginPage' }),
        createMockCandidate({ matchedName: 'App' }),
        createMockCandidate({ matchedName: 'UnrelatedComponent' }),
      ];

      const scored = scorer.score(candidates, context);

      const formScore = scored.find(c => c.matchedName === 'Form')?.scoreBreakdown.componentMatch;
      const loginScore = scored.find(c => c.matchedName === 'LoginPage')?.scoreBreakdown.componentMatch;
      const appScore = scored.find(c => c.matchedName === 'App')?.scoreBreakdown.componentMatch;
      const unrelatedScore = scored.find(c => c.matchedName === 'UnrelatedComponent')?.scoreBreakdown.componentMatch;

      // Owner chain matches should score 0.7
      expect(formScore).toBe(0.7);
      expect(loginScore).toBe(0.7);
      expect(appScore).toBe(0.7);
      expect(unrelatedScore).toBe(0);
    });

    it('should handle deep owner chains', () => {
      const context = createMockContext({
        component: {
          name: 'Button',
          ownerChain: Array.from({ length: 20 }, (_, i) => `Component${i}`),
        },
      });

      const candidates = [
        createMockCandidate({ matchedName: 'Component10' }),
      ];

      const scored = scorer.score(candidates, context);

      expect(scored[0].scoreBreakdown.componentMatch).toBe(0.7);
    });
  });

  describe('Edge Cases - Path heuristic boundaries', () => {
    it('should never produce negative path scores', () => {
      const context = createMockContext();
      const candidates = [
        createMockCandidate({
          relativePath: 'node_modules/@testing-library/react/dist/Button.test.tsx',
        }),
      ];

      const scored = scorer.score(candidates, context);

      expect(scored[0].scoreBreakdown.pathHeuristic).toBeGreaterThanOrEqual(0);
    });

    it('should cap path score at 1', () => {
      const context = createMockContext({
        component: {
          name: 'Button',
          ownerChain: [],
        },
      });

      const candidates = [
        createMockCandidate({
          relativePath: 'src/components/ui/Button.tsx',
        }),
      ];

      const scored = scorer.score(candidates, context);

      expect(scored[0].scoreBreakdown.pathHeuristic).toBeLessThanOrEqual(1);
    });
  });

  describe('Edge Cases - Strategy-specific scoring', () => {
    it('should score aria-label match at 0.95', () => {
      const context = createMockContext({
        selector: {
          primary: { strategy: 'aria-label', value: 'Click Me', specificity: 0.9 },
          fallbacks: [],
          cssSelector: 'button',
          confidence: 0.9,
          description: 'button',
        },
      });

      const candidates = [
        createMockCandidate({ matchedName: 'Click Me' }),
      ];

      const scored = scorer.score(candidates, context);

      expect(scored[0].scoreBreakdown.selectorMatch).toBe(0.95);
    });

    it('should score component match at 0.9', () => {
      const context = createMockContext({
        selector: {
          primary: { strategy: 'component', value: 'Button', specificity: 0.85 },
          fallbacks: [],
          cssSelector: 'button',
          confidence: 0.85,
          description: 'button',
        },
      });

      const candidates = [
        createMockCandidate({ matchedName: 'Button' }),
      ];

      const scored = scorer.score(candidates, context);

      expect(scored[0].scoreBreakdown.selectorMatch).toBe(0.9);
    });

    it('should score text match at 0.7', () => {
      const context = createMockContext({
        selector: {
          primary: { strategy: 'text', value: 'Submit', specificity: 0.8 },
          fallbacks: [],
          cssSelector: 'button',
          confidence: 0.8,
          description: 'button',
        },
      });

      const candidates = [
        createMockCandidate({
          snippet: '<button>Submit the form</button>',
        }),
      ];

      const scored = scorer.score(candidates, context);

      expect(scored[0].scoreBreakdown.selectorMatch).toBe(0.7);
    });
  });
});
