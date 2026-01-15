/**
 * Tests for FeatureCache.
 * Tests LRU eviction, TTL expiration, file invalidation, and cache operations.
 */

import type { SourceCandidate } from '@souple/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FeatureCache } from '../../src/source-mapper/feature-cache.js';

describe('FeatureCache', () => {
  let cache: FeatureCache;

  const createMockCandidate = (file: string, line: number): SourceCandidate => ({
    file,
    relativePath: file.replace('/project/', ''),
    line,
    snippet: `code at line ${line}`,
    score: 0.9,
    source: 'ast',
    scoreBreakdown: {
      selectorMatch: 0.9,
      classIntersection: 0,
      componentMatch: 0,
      pathHeuristic: 0,
      textMatch: 0,
    },
  });

  beforeEach(() => {
    vi.useFakeTimers();
    cache = new FeatureCache();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('basic operations', () => {
    it('should store and retrieve values', () => {
      const candidates = [createMockCandidate('/project/Button.tsx', 10)];
      const files = new Set(['/project/Button.tsx']);

      cache.set('key1', candidates, files);

      const result = cache.get('key1');

      expect(result).toEqual(candidates);
    });

    it('should return null for non-existent keys', () => {
      const result = cache.get('nonexistent');

      expect(result).toBeNull();
    });

    it('should check key existence', () => {
      const candidates = [createMockCandidate('/project/Button.tsx', 10)];
      const files = new Set(['/project/Button.tsx']);

      cache.set('key1', candidates, files);

      expect(cache.has('key1')).toBe(true);
      expect(cache.has('key2')).toBe(false);
    });

    it('should clear all entries', () => {
      const candidates = [createMockCandidate('/project/Button.tsx', 10)];
      const files = new Set(['/project/Button.tsx']);

      cache.set('key1', candidates, files);
      cache.set('key2', candidates, files);

      cache.clear();

      expect(cache.has('key1')).toBe(false);
      expect(cache.has('key2')).toBe(false);
      expect(cache.stats().size).toBe(0);
    });

    it('should return accurate stats', () => {
      const candidates = [createMockCandidate('/project/Button.tsx', 10)];
      const files = new Set(['/project/Button.tsx']);

      expect(cache.stats().size).toBe(0);

      cache.set('key1', candidates, files);
      expect(cache.stats().size).toBe(1);

      cache.set('key2', candidates, files);
      expect(cache.stats().size).toBe(2);

      cache.clear();
      expect(cache.stats().size).toBe(0);
    });
  });

  describe('LRU eviction', () => {
    it('should evict oldest entry when maxSize is reached', () => {
      const smallCache = new FeatureCache({ maxSize: 3 });
      const candidates = [createMockCandidate('/project/Button.tsx', 10)];
      const files = new Set(['/project/Button.tsx']);

      smallCache.set('key1', candidates, files);
      smallCache.set('key2', candidates, files);
      smallCache.set('key3', candidates, files);

      expect(smallCache.has('key1')).toBe(true);
      expect(smallCache.has('key2')).toBe(true);
      expect(smallCache.has('key3')).toBe(true);

      // Adding key4 should evict key1
      smallCache.set('key4', candidates, files);

      expect(smallCache.has('key1')).toBe(false);
      expect(smallCache.has('key2')).toBe(true);
      expect(smallCache.has('key3')).toBe(true);
      expect(smallCache.has('key4')).toBe(true);
    });

    it('should update LRU order on get', () => {
      const smallCache = new FeatureCache({ maxSize: 3 });
      const candidates = [createMockCandidate('/project/Button.tsx', 10)];
      const files = new Set(['/project/Button.tsx']);

      smallCache.set('key1', candidates, files);
      smallCache.set('key2', candidates, files);
      smallCache.set('key3', candidates, files);

      // Access key1 to make it most recently used
      smallCache.get('key1');

      // Adding key4 should evict key2 (oldest), not key1
      smallCache.set('key4', candidates, files);

      expect(smallCache.has('key1')).toBe(true);
      expect(smallCache.has('key2')).toBe(false);
      expect(smallCache.has('key3')).toBe(true);
      expect(smallCache.has('key4')).toBe(true);
    });

    it('should respect maxSize option', () => {
      const smallCache = new FeatureCache({ maxSize: 5 });
      const candidates = [createMockCandidate('/project/Button.tsx', 10)];
      const files = new Set(['/project/Button.tsx']);

      for (let i = 0; i < 10; i++) {
        smallCache.set(`key${i}`, candidates, files);
      }

      expect(smallCache.stats().size).toBeLessThanOrEqual(5);
    });

    it('should handle maxSize of 1', () => {
      const tinyCache = new FeatureCache({ maxSize: 1 });
      const candidates = [createMockCandidate('/project/Button.tsx', 10)];
      const files = new Set(['/project/Button.tsx']);

      tinyCache.set('key1', candidates, files);
      expect(tinyCache.has('key1')).toBe(true);

      tinyCache.set('key2', candidates, files);
      expect(tinyCache.has('key1')).toBe(false);
      expect(tinyCache.has('key2')).toBe(true);
    });
  });

  describe('TTL expiration', () => {
    it('should expire entries after TTL', () => {
      const shortTTL = new FeatureCache({ ttl: 1000 }); // 1 second
      const candidates = [createMockCandidate('/project/Button.tsx', 10)];
      const files = new Set(['/project/Button.tsx']);

      shortTTL.set('key1', candidates, files);

      expect(shortTTL.has('key1')).toBe(true);
      expect(shortTTL.get('key1')).toEqual(candidates);

      // Advance time by 500ms (within TTL)
      vi.advanceTimersByTime(500);
      expect(shortTTL.has('key1')).toBe(true);

      // Advance time by another 600ms (past TTL)
      vi.advanceTimersByTime(600);
      expect(shortTTL.has('key1')).toBe(false);
      expect(shortTTL.get('key1')).toBeNull();
    });

    it('should handle different TTL values', () => {
      const cache1 = new FeatureCache({ ttl: 1000 });
      const cache2 = new FeatureCache({ ttl: 5000 });
      const candidates = [createMockCandidate('/project/Button.tsx', 10)];
      const files = new Set(['/project/Button.tsx']);

      cache1.set('key1', candidates, files);
      cache2.set('key2', candidates, files);

      vi.advanceTimersByTime(2000);

      expect(cache1.has('key1')).toBe(false);
      expect(cache2.has('key2')).toBe(true);
    });

    it('should respect default TTL of 10 minutes', () => {
      const defaultCache = new FeatureCache();
      const candidates = [createMockCandidate('/project/Button.tsx', 10)];
      const files = new Set(['/project/Button.tsx']);

      defaultCache.set('key1', candidates, files);

      // 9 minutes - should still exist
      vi.advanceTimersByTime(9 * 60 * 1000);
      expect(defaultCache.has('key1')).toBe(true);

      // 2 more minutes (total 11 minutes) - should be expired
      vi.advanceTimersByTime(2 * 60 * 1000);
      expect(defaultCache.has('key1')).toBe(false);
    });
  });

  describe('file invalidation', () => {
    it('should invalidate entries dependent on a file', () => {
      const candidates1 = [createMockCandidate('/project/Button.tsx', 10)];
      const candidates2 = [createMockCandidate('/project/Card.tsx', 20)];
      const candidates3 = [
        createMockCandidate('/project/Button.tsx', 10),
        createMockCandidate('/project/Card.tsx', 20),
      ];

      cache.set('key1', candidates1, new Set(['/project/Button.tsx']));
      cache.set('key2', candidates2, new Set(['/project/Card.tsx']));
      cache.set('key3', candidates3, new Set(['/project/Button.tsx', '/project/Card.tsx']));

      const invalidated = cache.invalidateFile('/project/Button.tsx');

      expect(invalidated).toBe(2); // key1 and key3
      expect(cache.has('key1')).toBe(false);
      expect(cache.has('key2')).toBe(true);
      expect(cache.has('key3')).toBe(false);
    });

    it('should return 0 when no entries are invalidated', () => {
      const candidates = [createMockCandidate('/project/Button.tsx', 10)];
      cache.set('key1', candidates, new Set(['/project/Button.tsx']));

      const invalidated = cache.invalidateFile('/project/Card.tsx');

      expect(invalidated).toBe(0);
      expect(cache.has('key1')).toBe(true);
    });

    it('should invalidate multiple entries for the same file', () => {
      const candidates = [createMockCandidate('/project/Button.tsx', 10)];

      cache.set('key1', candidates, new Set(['/project/Button.tsx']));
      cache.set('key2', candidates, new Set(['/project/Button.tsx']));
      cache.set('key3', candidates, new Set(['/project/Button.tsx']));

      const invalidated = cache.invalidateFile('/project/Button.tsx');

      expect(invalidated).toBe(3);
      expect(cache.stats().size).toBe(0);
    });

    it('should handle invalidation of non-existent file', () => {
      const candidates = [createMockCandidate('/project/Button.tsx', 10)];
      cache.set('key1', candidates, new Set(['/project/Button.tsx']));

      const invalidated = cache.invalidateFile('/project/NonExistent.tsx');

      expect(invalidated).toBe(0);
      expect(cache.has('key1')).toBe(true);
    });

    it('should track multiple file dependencies', () => {
      const candidates = [
        createMockCandidate('/project/Button.tsx', 10),
        createMockCandidate('/project/Card.tsx', 20),
        createMockCandidate('/project/Form.tsx', 30),
      ];

      cache.set(
        'key1',
        candidates,
        new Set(['/project/Button.tsx', '/project/Card.tsx', '/project/Form.tsx'])
      );

      // Invalidating any of the three files should remove the entry
      cache.invalidateFile('/project/Card.tsx');

      expect(cache.has('key1')).toBe(false);
    });
  });

  describe('edge cases', () => {
    it('should handle empty candidates array', () => {
      cache.set('key1', [], new Set());

      const result = cache.get('key1');

      expect(result).toEqual([]);
    });

    it('should handle empty file dependencies', () => {
      const candidates = [createMockCandidate('/project/Button.tsx', 10)];

      cache.set('key1', candidates, new Set());

      const invalidated = cache.invalidateFile('/project/Button.tsx');

      expect(invalidated).toBe(0);
      expect(cache.has('key1')).toBe(true);
    });

    it('should handle overwriting existing key', () => {
      const candidates1 = [createMockCandidate('/project/Button.tsx', 10)];
      const candidates2 = [createMockCandidate('/project/Card.tsx', 20)];

      cache.set('key1', candidates1, new Set(['/project/Button.tsx']));
      cache.set('key1', candidates2, new Set(['/project/Card.tsx']));

      const result = cache.get('key1');

      expect(result).toEqual(candidates2);
    });

    it('should maintain independence between cache instances', () => {
      const cache1 = new FeatureCache();
      const cache2 = new FeatureCache();
      const candidates = [createMockCandidate('/project/Button.tsx', 10)];

      cache1.set('key1', candidates, new Set(['/project/Button.tsx']));

      expect(cache1.has('key1')).toBe(true);
      expect(cache2.has('key1')).toBe(false);
    });

    it('should handle very large file sets', () => {
      const candidates = [createMockCandidate('/project/Button.tsx', 10)];
      const largeFileSet = new Set(Array.from({ length: 1000 }, (_, i) => `/project/File${i}.tsx`));

      cache.set('key1', candidates, largeFileSet);

      expect(cache.has('key1')).toBe(true);

      // Invalidating any file in the set should work
      const invalidated = cache.invalidateFile('/project/File500.tsx');

      expect(invalidated).toBe(1);
      expect(cache.has('key1')).toBe(false);
    });

    it('should handle many candidates', () => {
      const manyCandidates = Array.from({ length: 100 }, (_, i) =>
        createMockCandidate(`/project/File${i}.tsx`, i)
      );
      const files = new Set(manyCandidates.map((c) => c.file));

      cache.set('key1', manyCandidates, files);

      const result = cache.get('key1');

      expect(result).toEqual(manyCandidates);
      expect(result?.length).toBe(100);
    });
  });

  describe('stats', () => {
    it('should return correct maxSize', () => {
      const cache1 = new FeatureCache({ maxSize: 50 });
      const cache2 = new FeatureCache({ maxSize: 100 });

      expect(cache1.stats().maxSize).toBe(50);
      expect(cache2.stats().maxSize).toBe(100);
    });

    it('should return default maxSize of 200', () => {
      const defaultCache = new FeatureCache();

      expect(defaultCache.stats().maxSize).toBe(200);
    });

    it('should update size as entries are added and removed', () => {
      const candidates = [createMockCandidate('/project/Button.tsx', 10)];
      const files = new Set(['/project/Button.tsx']);

      expect(cache.stats().size).toBe(0);

      cache.set('key1', candidates, files);
      expect(cache.stats().size).toBe(1);

      cache.set('key2', candidates, files);
      cache.set('key3', candidates, files);
      expect(cache.stats().size).toBe(3);

      cache.invalidateFile('/project/Button.tsx');
      expect(cache.stats().size).toBe(0);
    });
  });

  describe('options', () => {
    it('should use default options when none provided', () => {
      const defaultCache = new FeatureCache();
      const candidates = [createMockCandidate('/project/Button.tsx', 10)];

      // Should use default maxSize (200) and TTL (10 minutes)
      for (let i = 0; i < 250; i++) {
        defaultCache.set(`key${i}`, candidates, new Set());
      }

      expect(defaultCache.stats().size).toBeLessThanOrEqual(200);
    });

    it('should merge custom options with defaults', () => {
      const cache1 = new FeatureCache({ maxSize: 50 });
      const cache2 = new FeatureCache({ ttl: 5000 });

      // cache1 should have custom maxSize but default TTL
      // cache2 should have custom TTL but default maxSize

      expect(cache1.stats().maxSize).toBe(50);
      expect(cache2.stats().maxSize).toBe(200);
    });

    it('should handle maxSize of 0 gracefully', () => {
      const zeroCache = new FeatureCache({ maxSize: 0 });
      const candidates = [createMockCandidate('/project/Button.tsx', 10)];

      zeroCache.set('key1', candidates, new Set());

      expect(zeroCache.stats().size).toBe(0);
    });
  });

  describe('concurrent operations', () => {
    it('should handle rapid sequential operations', () => {
      const candidates = [createMockCandidate('/project/Button.tsx', 10)];
      const files = new Set(['/project/Button.tsx']);

      for (let i = 0; i < 100; i++) {
        cache.set(`key${i}`, candidates, files);
      }

      for (let i = 0; i < 100; i++) {
        expect(cache.get(`key${i}`)).toBeDefined();
      }

      cache.clear();

      for (let i = 0; i < 100; i++) {
        expect(cache.has(`key${i}`)).toBe(false);
      }
    });

    it('should handle interleaved operations', () => {
      const candidates = [createMockCandidate('/project/Button.tsx', 10)];
      const files = new Set(['/project/Button.tsx']);

      cache.set('key1', candidates, files);
      expect(cache.get('key1')).toBeDefined();

      cache.set('key2', candidates, files);
      cache.invalidateFile('/project/Button.tsx');

      expect(cache.has('key1')).toBe(false);
      expect(cache.has('key2')).toBe(false);

      cache.set('key3', candidates, files);
      expect(cache.has('key3')).toBe(true);
    });
  });
});
