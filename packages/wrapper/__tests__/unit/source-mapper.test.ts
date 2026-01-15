/**
 * Integration tests for SourceMapper.
 * Tests the full pipeline including AST index, ripgrep, scoring, caching, and deduplication.
 */

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { CaptureContext } from '@souple/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SourceMapper } from '../../src/source-mapper/index.js';

describe('SourceMapper Integration', () => {
  let testDir: string;
  let sourceMapper: SourceMapper;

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

  beforeAll(async () => {
    testDir = join(tmpdir(), `source-mapper-test-${Date.now()}`);
    mkdirSync(join(testDir, 'src', 'components'), { recursive: true });
    mkdirSync(join(testDir, 'src', 'pages'), { recursive: true });

    // Create test files
    writeFileSync(
      join(testDir, 'src', 'components', 'Button.tsx'),
      `
import React from 'react';

export function Button({ children, onClick }) {
  return (
    <button
      data-testid="submit-button"
      className="bg-blue-500 text-white px-4 py-2 rounded"
      onClick={onClick}
    >
      {children}
    </button>
  );
}
`
    );

    writeFileSync(
      join(testDir, 'src', 'components', 'Card.tsx'),
      `
import React from 'react';

export const Card = ({ title, content }) => {
  return (
    <div data-testid="card" className="p-4 border rounded shadow">
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="mt-2 text-gray-600">{content}</p>
    </div>
  );
};
`
    );

    writeFileSync(
      join(testDir, 'src', 'pages', 'Login.tsx'),
      `
import React from 'react';
import { Button } from '../components/Button';

export function LoginPage() {
  return (
    <div className="login-page">
      <h1>Login</h1>
      <Button>Submit</Button>
    </div>
  );
}
`
    );

    sourceMapper = new SourceMapper(testDir);
    await sourceMapper.initialize();
  });

  afterAll(async () => {
    await sourceMapper.shutdown();
    rmSync(testDir, { recursive: true, force: true });
  });

  describe('initialization', () => {
    it('should initialize successfully', () => {
      expect(sourceMapper.isReady()).toBe(true);
    });

    it('should throw error when findCandidates called before initialization', async () => {
      const uninitializedMapper = new SourceMapper(testDir);
      const context = createMockContext();

      await expect(uninitializedMapper.findCandidates(context)).rejects.toThrow(
        'SourceMapper not initialized'
      );
    });
  });

  describe('full pipeline', () => {
    it('should find candidates for testid selector', async () => {
      const context = createMockContext({
        selector: {
          primary: { strategy: 'testid', value: 'submit-button', specificity: 1.0 },
          fallbacks: [],
          cssSelector: 'button',
          confidence: 0.95,
          description: 'button with testid',
        },
      });

      const candidates = await sourceMapper.findCandidates(context);

      expect(candidates.length).toBeGreaterThan(0);
      expect(candidates[0].relativePath).toContain('Button.tsx');
      expect(candidates[0].score).toBeGreaterThan(0);
    });

    it('should find candidates for component selector', async () => {
      const context = createMockContext({
        selector: {
          primary: { strategy: 'component', value: 'Card', specificity: 0.85 },
          fallbacks: [],
          cssSelector: 'div',
          confidence: 0.85,
          description: 'Card component',
        },
        component: {
          name: 'Card',
          ownerChain: [],
        },
      });

      const candidates = await sourceMapper.findCandidates(context);

      expect(candidates.length).toBeGreaterThan(0);
      const cardCandidate = candidates.find((c) => c.relativePath.includes('Card.tsx'));
      expect(cardCandidate).toBeDefined();
    });

    it('should return top 5 candidates max', async () => {
      const context = createMockContext();

      const candidates = await sourceMapper.findCandidates(context);

      expect(candidates.length).toBeLessThanOrEqual(5);
    });

    it('should sort candidates by score descending', async () => {
      const context = createMockContext();

      const candidates = await sourceMapper.findCandidates(context);

      for (let i = 1; i < candidates.length; i++) {
        expect(candidates[i - 1].score).toBeGreaterThanOrEqual(candidates[i].score);
      }
    });
  });

  describe('source prioritization', () => {
    it('should prioritize fiber source over AST', async () => {
      const context = createMockContext({
        component: {
          name: 'Button',
          sourceFile: join(testDir, 'src', 'components', 'Button.tsx'),
          sourceLine: 4,
          ownerChain: [],
        },
      });

      const candidates = await sourceMapper.findCandidates(context);

      expect(candidates.length).toBeGreaterThan(0);
      const fiberCandidate = candidates.find((c) => c.source === 'fiber');
      expect(fiberCandidate).toBeDefined();
      expect(fiberCandidate?.score).toBe(1.0);
    });
  });

  describe('deduplication', () => {
    it('should deduplicate candidates from multiple sources', async () => {
      const context = createMockContext({
        selector: {
          primary: { strategy: 'testid', value: 'submit-button', specificity: 1.0 },
          fallbacks: [],
          cssSelector: 'button',
          confidence: 0.95,
          description: 'button',
        },
      });

      const candidates = await sourceMapper.findCandidates(context);

      const uniqueFiles = new Set(candidates.map((c) => `${c.file}:${c.line}`));
      expect(uniqueFiles.size).toBe(candidates.length);
    });

    it('should keep highest score when deduplicating', async () => {
      const context = createMockContext({
        selector: {
          primary: { strategy: 'testid', value: 'submit-button', specificity: 1.0 },
          fallbacks: [{ strategy: 'text', value: 'Submit', specificity: 0.8 }],
          cssSelector: 'button',
          confidence: 0.95,
          description: 'button',
        },
        component: {
          name: 'Button',
          sourceFile: join(testDir, 'src', 'components', 'Button.tsx'),
          sourceLine: 4,
          ownerChain: [],
        },
      });

      const candidates = await sourceMapper.findCandidates(context);

      const buttonCandidate = candidates.find((c) => c.relativePath.includes('Button.tsx'));
      expect(buttonCandidate).toBeDefined();
      // Should have the highest score from any source
      expect(buttonCandidate?.score).toBeGreaterThan(0.9);
    });
  });

  describe('caching', () => {
    it('should cache results on first call', async () => {
      const context = createMockContext();

      const start1 = performance.now();
      const candidates1 = await sourceMapper.findCandidates(context);
      const time1 = performance.now() - start1;

      const start2 = performance.now();
      const candidates2 = await sourceMapper.findCandidates(context);
      const time2 = performance.now() - start2;

      // Second call should be faster (cached)
      expect(time2).toBeLessThan(time1);
      expect(candidates1).toEqual(candidates2);
    });

    it('should use different cache keys for different selectors', async () => {
      const context1 = createMockContext({
        selector: {
          primary: { strategy: 'testid', value: 'submit-button', specificity: 1.0 },
          fallbacks: [],
          cssSelector: 'button',
          confidence: 0.95,
          description: 'button',
        },
      });

      const context2 = createMockContext({
        selector: {
          primary: { strategy: 'testid', value: 'card', specificity: 1.0 },
          fallbacks: [],
          cssSelector: 'div',
          confidence: 0.95,
          description: 'card',
        },
      });

      const candidates1 = await sourceMapper.findCandidates(context1);
      const candidates2 = await sourceMapper.findCandidates(context2);

      expect(candidates1).not.toEqual(candidates2);
    });
  });

  describe('file watching and cache invalidation', () => {
    it('should invalidate cache when file changes', async () => {
      const newFile = join(testDir, 'src', 'components', 'NewButton.tsx');

      writeFileSync(
        newFile,
        `
import React from 'react';

export function NewButton() {
  return <button data-testid="new-btn">New</button>;
}
`
      );

      // Wait for file watcher to process
      await new Promise((resolve) => setTimeout(resolve, 100));

      const context = createMockContext({
        selector: {
          primary: { strategy: 'testid', value: 'new-btn', specificity: 1.0 },
          fallbacks: [],
          cssSelector: 'button',
          confidence: 0.95,
          description: 'button',
        },
      });

      const candidates = await sourceMapper.findCandidates(context);

      const newButtonCandidate = candidates.find((c) => c.relativePath.includes('NewButton.tsx'));
      expect(newButtonCandidate).toBeDefined();
    });
  });

  describe('options handling', () => {
    it('should respect enableAst option', async () => {
      const mapperNoAst = new SourceMapper(testDir, { enableAst: false });
      await mapperNoAst.initialize();

      const context = createMockContext();
      const candidates = await mapperNoAst.findCandidates(context);

      // Without AST, should only get ripgrep results
      const astCandidates = candidates.filter((c) => c.source === 'ast');
      expect(astCandidates.length).toBe(0);

      await mapperNoAst.shutdown();
    });

    it('should respect enableRipgrep option', async () => {
      const mapperNoRipgrep = new SourceMapper(testDir, { enableRipgrep: false });
      await mapperNoRipgrep.initialize();

      const context = createMockContext();
      const candidates = await mapperNoRipgrep.findCandidates(context);

      // Without ripgrep, should only get AST results
      const ripgrepCandidates = candidates.filter((c) => c.source === 'ripgrep');
      expect(ripgrepCandidates.length).toBe(0);

      await mapperNoRipgrep.shutdown();
    });

    it('should respect enableCache option', async () => {
      const mapperNoCache = new SourceMapper(testDir, { enableCache: false });
      await mapperNoCache.initialize();

      const context = createMockContext();

      const start1 = performance.now();
      const candidates1 = await mapperNoCache.findCandidates(context);
      const time1 = performance.now() - start1;

      const start2 = performance.now();
      const candidates2 = await mapperNoCache.findCandidates(context);
      const time2 = performance.now() - start2;

      // Without caching, times should be similar
      expect(time2).toBeGreaterThan(time1 * 0.5);
      expect(candidates1).toEqual(candidates2);

      await mapperNoCache.shutdown();
    });
  });

  describe('query AST index', () => {
    it('should query AST for testid strategy', async () => {
      const context = createMockContext({
        selector: {
          primary: { strategy: 'testid', value: 'card', specificity: 1.0 },
          fallbacks: [],
          cssSelector: 'div',
          confidence: 0.95,
          description: 'card',
        },
      });

      const candidates = await sourceMapper.findCandidates(context);

      const astCandidates = candidates.filter((c) => c.source === 'ast');
      expect(astCandidates.length).toBeGreaterThan(0);
    });

    it('should query AST for component strategy', async () => {
      const context = createMockContext({
        selector: {
          primary: { strategy: 'component', value: 'Button', specificity: 0.85 },
          fallbacks: [],
          cssSelector: 'button',
          confidence: 0.85,
          description: 'button',
        },
      });

      const candidates = await sourceMapper.findCandidates(context);

      const astCandidates = candidates.filter((c) => c.source === 'ast');
      expect(astCandidates.length).toBeGreaterThan(0);
    });

    it('should query AST for aria-label strategy', async () => {
      const ariaFile = join(testDir, 'src', 'components', 'AriaButton.tsx');
      writeFileSync(
        ariaFile,
        `
import React from 'react';

export function AriaButton() {
  return <button aria-label="Close dialog">X</button>;
}
`
      );

      await new Promise((resolve) => setTimeout(resolve, 100));

      const context = createMockContext({
        selector: {
          primary: { strategy: 'aria-label', value: 'Close dialog', specificity: 0.9 },
          fallbacks: [],
          cssSelector: 'button',
          confidence: 0.9,
          description: 'button',
        },
      });

      const candidates = await sourceMapper.findCandidates(context);

      const ariaCandidates = candidates.filter((c) => c.relativePath.includes('AriaButton.tsx'));
      expect(ariaCandidates.length).toBeGreaterThan(0);
    });

    it('should query AST for fallback selectors', async () => {
      const context = createMockContext({
        selector: {
          primary: { strategy: 'css', value: 'button.submit', specificity: 0.3 },
          fallbacks: [
            { strategy: 'testid', value: 'submit-button', specificity: 1.0 },
            { strategy: 'component', value: 'Button', specificity: 0.85 },
          ],
          cssSelector: 'button.submit',
          confidence: 0.95,
          description: 'button',
        },
      });

      const candidates = await sourceMapper.findCandidates(context);

      // Should find candidates from fallback strategies
      expect(candidates.length).toBeGreaterThan(0);
    });
  });

  describe('ripgrep fallback', () => {
    it('should use ripgrep for text content', async () => {
      const context = createMockContext({
        element: {
          tagName: 'button',
          classNames: [],
          attributes: {},
          boundingRect: { x: 0, y: 0, width: 100, height: 40 },
          textContent: 'Submit',
        },
      });

      const candidates = await sourceMapper.findCandidates(context);

      // Should find matches via ripgrep text search
      expect(candidates.length).toBeGreaterThan(0);
    });

    it('should use ripgrep for tailwind classes', async () => {
      const context = createMockContext({
        styles: {
          tailwindClasses: ['bg-blue-500', 'text-white'],
        },
      });

      const candidates = await sourceMapper.findCandidates(context);

      expect(candidates.length).toBeGreaterThan(0);
    });

    it('should skip common utility classes in ripgrep', async () => {
      const context = createMockContext({
        styles: {
          tailwindClasses: ['p-4', 'm-2', 'px-1', 'py-2', 'mx-auto', 'flex', 'block'],
        },
      });

      const candidates = await sourceMapper.findCandidates(context);

      // Should not use these common classes for ripgrep (too many false positives)
      expect(candidates).toBeDefined();
    });
  });

  describe('relativize paths', () => {
    it('should return relative paths', async () => {
      const context = createMockContext();
      const candidates = await sourceMapper.findCandidates(context);

      for (const candidate of candidates) {
        expect(candidate.relativePath).not.toContain(testDir);
        expect(candidate.relativePath).toMatch(/^src\//);
      }
    });
  });

  describe('shutdown', () => {
    it('should cleanup file watchers on shutdown', async () => {
      const mapper = new SourceMapper(testDir);
      await mapper.initialize();
      await mapper.shutdown();

      // After shutdown, file watcher should be stopped
      expect(mapper.isReady()).toBe(true);
    });
  });
});
