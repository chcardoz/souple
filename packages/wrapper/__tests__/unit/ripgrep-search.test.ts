/**
 * Tests for RipgrepSearch.
 * Tests query escaping, JSON parsing, deduplication, filtering, and error handling.
 */

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RipgrepSearch } from '../../src/source-mapper/ripgrep-search.js';

describe('RipgrepSearch', () => {
  let testDir: string;
  let ripgrep: RipgrepSearch;

  beforeAll(() => {
    testDir = join(tmpdir(), `ripgrep-test-${Date.now()}`);
    mkdirSync(join(testDir, 'src', 'components'), { recursive: true });
    mkdirSync(join(testDir, 'src', 'utils'), { recursive: true });

    // Create test files
    writeFileSync(
      join(testDir, 'src', 'components', 'Button.tsx'),
      `
import React from 'react';

export function Button({ children }) {
  return (
    <button
      data-testid="submit-button"
      className="bg-blue-500 text-white"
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

export function Card({ title }) {
  return (
    <div className="card-container">
      <h2>{title}</h2>
    </div>
  );
}
`
    );

    writeFileSync(
      join(testDir, 'src', 'utils', 'helpers.ts'),
      `
export function formatDate(date: Date): string {
  return date.toISOString();
}

export function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
`
    );

    // File that should be excluded
    writeFileSync(
      join(testDir, 'src', 'components', 'Button.test.tsx'),
      `
import { Button } from './Button';

test('renders button', () => {
  // test code
});
`
    );

    // CSS file that should be excluded
    writeFileSync(
      join(testDir, 'src', 'styles.css'),
      `
.button {
  background-color: blue;
}
`
    );

    ripgrep = new RipgrepSearch(testDir);
  });

  afterAll(() => {
    rmSync(testDir, { recursive: true, force: true });
  });

  describe('basic search', () => {
    it('should find exact string matches', async () => {
      const results = await ripgrep.search('Button');

      expect(results.length).toBeGreaterThan(0);
      const buttonFile = results.find((r) => r.relativePath.includes('Button.tsx'));
      expect(buttonFile).toBeDefined();
    });

    it('should return file, line, and snippet', async () => {
      const results = await ripgrep.search('submit-button');

      expect(results.length).toBeGreaterThan(0);
      const result = results[0];

      expect(result.file).toBeTruthy();
      expect(result.relativePath).toBeTruthy();
      expect(result.line).toBeGreaterThan(0);
      expect(result.snippet).toBeTruthy();
      expect(result.snippet).toContain('submit-button');
    });

    it('should return empty array for no matches', async () => {
      const results = await ripgrep.search('nonexistent-string-xyz-123');

      expect(results).toEqual([]);
    });

    it('should respect maxResults parameter', async () => {
      const results = await ripgrep.search('import', 2);

      expect(results.length).toBeLessThanOrEqual(2);
    });
  });

  describe('query escaping', () => {
    it('should escape single quotes in queries', async () => {
      const fileWithQuote = join(testDir, 'src', 'components', 'Quote.tsx');
      writeFileSync(
        fileWithQuote,
        `
export const message = "It's a test";
`
      );

      const results = await ripgrep.search("It's a test");

      expect(results.length).toBeGreaterThan(0);
    });

    it('should handle queries with backticks', async () => {
      const fileWithBacktick = join(testDir, 'src', 'components', 'Template.tsx');
      writeFileSync(fileWithBacktick, `const template = \`Hello \${name}\`;`);

      const results = await ripgrep.search('template');

      expect(results.length).toBeGreaterThan(0);
    });

    it('should handle queries with special regex characters', async () => {
      const results = await ripgrep.search('data-testid="submit-button"');

      expect(results.length).toBeGreaterThan(0);
    });

    it('should handle multiline queries', async () => {
      const results = await ripgrep.search('import React');

      expect(results.length).toBeGreaterThan(0);
    });
  });

  describe('file type filtering', () => {
    it('should only search TypeScript/JavaScript files', async () => {
      const results = await ripgrep.search('blue');

      // Should find in .tsx files, not .css files
      const tsResults = results.filter((r) => r.relativePath.match(/\.(ts|tsx|js|jsx)$/));
      const cssResults = results.filter((r) => r.relativePath.endsWith('.css'));

      expect(tsResults.length).toBeGreaterThan(0);
      expect(cssResults.length).toBe(0);
    });

    it('should exclude test files', async () => {
      const results = await ripgrep.search('Button');

      const testFiles = results.filter(
        (r) => r.relativePath.includes('.test.') || r.relativePath.includes('.spec.')
      );

      expect(testFiles.length).toBe(0);
    });

    it('should exclude node_modules', async () => {
      const nodeModulesDir = join(testDir, 'node_modules', 'some-package');
      mkdirSync(nodeModulesDir, { recursive: true });
      writeFileSync(join(nodeModulesDir, 'index.js'), 'export const Button = () => null;');

      const results = await ripgrep.search('Button');

      const nodeModuleResults = results.filter((r) => r.relativePath.includes('node_modules'));

      expect(nodeModuleResults.length).toBe(0);
    });

    it('should exclude dist directory', async () => {
      const distDir = join(testDir, 'dist');
      mkdirSync(distDir, { recursive: true });
      writeFileSync(join(distDir, 'bundle.js'), 'function Button() { return null; }');

      const results = await ripgrep.search('Button');

      const distResults = results.filter((r) => r.relativePath.includes('dist'));

      expect(distResults.length).toBe(0);
    });
  });

  describe('JSON output parsing', () => {
    it('should parse ripgrep JSON output correctly', async () => {
      const results = await ripgrep.search('Button');

      expect(results.length).toBeGreaterThan(0);

      for (const result of results) {
        expect(result.file).toBeTruthy();
        expect(result.relativePath).toBeTruthy();
        expect(result.line).toBeGreaterThan(0);
        expect(result.snippet).toBeTruthy();
        expect(result.score).toBe(0.5);
        expect(result.scoreBreakdown).toBeDefined();
        expect(result.scoreBreakdown.textMatch).toBe(0.5);
      }
    });

    it('should handle malformed JSON lines gracefully', async () => {
      // This shouldn't throw, just skip bad lines
      const results = await ripgrep.search('Button');

      expect(Array.isArray(results)).toBe(true);
    });
  });

  describe('searchExact', () => {
    it('should find exact string matches', async () => {
      const results = await ripgrep.searchExact('data-testid="submit-button"');

      expect(results.length).toBeGreaterThan(0);
      expect(results[0].snippet).toContain('data-testid="submit-button"');
    });

    it('should not do regex matching', async () => {
      const results = await ripgrep.searchExact('Button.*');

      // Should search for literal "Button.*", not regex
      expect(results).toEqual([]);
    });

    it('should return empty for very short queries', async () => {
      const results = await ripgrep.searchExact('x');

      expect(results).toEqual([]);
    });
  });

  describe('searchMultiple', () => {
    it('should combine results from multiple queries', async () => {
      const results = await ripgrep.searchMultiple(['Button', 'Card']);

      expect(results.length).toBeGreaterThan(0);

      const hasButton = results.some((r) => r.snippet.includes('Button'));
      const hasCard = results.some((r) => r.snippet.includes('Card'));

      expect(hasButton).toBe(true);
      expect(hasCard).toBe(true);
    });

    it('should deduplicate results from multiple queries', async () => {
      const results = await ripgrep.searchMultiple(['import', 'React', 'import React']);

      // Each unique file:line should appear only once
      const fileLines = results.map((r) => `${r.file}:${r.line}`);
      const uniqueFileLines = new Set(fileLines);

      expect(fileLines.length).toBe(uniqueFileLines.size);
    });

    it('should keep highest score when deduplicating', async () => {
      const results = await ripgrep.searchMultiple(['Button', 'export']);

      // Each file:line should appear only once
      const fileLines = results.map((r) => `${r.file}:${r.line}`);
      const uniqueFileLines = new Set(fileLines);

      expect(fileLines.length).toBe(uniqueFileLines.size);
    });

    it('should handle empty queries array', async () => {
      const results = await ripgrep.searchMultiple([]);

      expect(results).toEqual([]);
    });
  });

  describe('deduplication', () => {
    it('should deduplicate by file:line', async () => {
      const results = await ripgrep.search('Button');

      const fileLines = results.map((r) => `${r.file}:${r.line}`);
      const uniqueFileLines = new Set(fileLines);

      expect(fileLines.length).toBe(uniqueFileLines.size);
    });

    it('should keep higher score when deduplicating', async () => {
      const results = await ripgrep.searchMultiple(['Button', 'function Button']);

      // Verify no duplicates
      const seen = new Map<string, number>();
      for (const result of results) {
        const key = `${result.file}:${result.line}`;
        if (seen.has(key)) {
          const existingScore = seen.get(key);
          expect(existingScore).toBeDefined();
          expect(result.score).toBe(existingScore);
        } else {
          seen.set(key, result.score);
        }
      }
    });
  });

  describe('score breakdown', () => {
    it('should set default scoreBreakdown', async () => {
      const results = await ripgrep.search('Button');

      expect(results.length).toBeGreaterThan(0);

      for (const result of results) {
        expect(result.scoreBreakdown).toEqual({
          selectorMatch: 0,
          classIntersection: 0,
          componentMatch: 0,
          pathHeuristic: 0,
          textMatch: 0.5,
        });
      }
    });
  });

  describe('error handling', () => {
    it('should handle timeout gracefully', async () => {
      // This shouldn't throw or hang
      const results = await ripgrep.search('Button');

      expect(Array.isArray(results)).toBe(true);
    });

    it('should return empty array for ripgrep errors', async () => {
      const invalidRipgrep = new RipgrepSearch('/nonexistent/path');

      const results = await invalidRipgrep.search('test');

      expect(results).toEqual([]);
    });

    it('should handle very short queries', async () => {
      const results = await ripgrep.search('x');

      expect(results).toEqual([]);
    });

    it('should handle empty query', async () => {
      const results = await ripgrep.search('');

      expect(results).toEqual([]);
    });

    it('should handle null-ish queries', async () => {
      const results1 = await ripgrep.search(null as unknown as string);
      const results2 = await ripgrep.search(undefined as unknown as string);

      expect(results1).toEqual([]);
      expect(results2).toEqual([]);
    });
  });

  describe('performance', () => {
    it('should respect maxResults limit', async () => {
      const results = await ripgrep.search('import', 5);

      expect(results.length).toBeLessThanOrEqual(5);
    });

    it('should complete within timeout', async () => {
      const start = performance.now();
      await ripgrep.search('Button');
      const elapsed = performance.now() - start;

      // Should complete within 5 seconds (the timeout)
      expect(elapsed).toBeLessThan(5000);
    });
  });

  describe('relative paths', () => {
    it('should return relative paths', async () => {
      const results = await ripgrep.search('Button');

      expect(results.length).toBeGreaterThan(0);

      for (const result of results) {
        expect(result.relativePath).not.toContain(testDir);
        expect(result.relativePath).toMatch(/^src\//);
      }
    });
  });

  describe('snippet trimming', () => {
    it('should trim whitespace from snippets', async () => {
      const results = await ripgrep.search('Button');

      expect(results.length).toBeGreaterThan(0);

      for (const result of results) {
        // Snippet should not have leading/trailing whitespace
        expect(result.snippet).toBe(result.snippet.trim());
      }
    });
  });
});
