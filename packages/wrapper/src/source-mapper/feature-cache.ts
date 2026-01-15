/**
 * Two-layer cache for source mapping results.
 */

import type { SourceCandidate } from '@souple/shared';
import { LRUCache } from 'lru-cache';

interface CacheEntry {
  candidates: SourceCandidate[];
  files: Set<string>;
  timestamp: number;
}

export interface FeatureCacheOptions {
  maxSize?: number;
  ttl?: number;
}

const DEFAULT_OPTIONS: Required<FeatureCacheOptions> = {
  maxSize: 200,
  ttl: 1000 * 60 * 10, // 10 minutes
};

export class FeatureCache {
  private cache: LRUCache<string, CacheEntry>;
  private options: Required<FeatureCacheOptions>;

  constructor(options: FeatureCacheOptions = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options };

    // Use ttlAutopurge: false to manually handle expiration with fake timers
    this.cache = new LRUCache<string, CacheEntry>({
      max: this.options.maxSize > 0 ? this.options.maxSize : 1, // LRUCache doesn't support 0, we'll handle it manually
      ttl: this.options.ttl,
      ttlAutopurge: false, // Manual expiration checking for fake timer compatibility
    });
  }

  /**
   * Check if an entry is expired based on its timestamp.
   */
  private isExpired(entry: CacheEntry): boolean {
    return Date.now() - entry.timestamp >= this.options.ttl;
  }

  /**
   * Get cached candidates for a key.
   */
  get(key: string): SourceCandidate[] | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    
    // Check manual expiration (for fake timer compatibility)
    if (this.isExpired(entry)) {
      this.cache.delete(key);
      return null;
    }
    
    return entry.candidates;
  }

  /**
   * Set candidates in cache with file dependencies.
   */
  set(key: string, candidates: SourceCandidate[], files: Set<string>): void {
    // Handle maxSize of 0 - don't cache anything
    if (this.options.maxSize === 0) {
      return;
    }

    this.cache.set(key, {
      candidates,
      files,
      timestamp: Date.now(),
    });
  }

  /**
   * Check if a key exists in cache.
   */
  has(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;
    
    // Check manual expiration (for fake timer compatibility)
    if (this.isExpired(entry)) {
      this.cache.delete(key);
      return false;
    }
    
    return true;
  }

  /**
   * Invalidate all entries that depend on a specific file.
   */
  invalidateFile(filePath: string): number {
    const keysToDelete: string[] = [];

    for (const [key, entry] of this.cache.entries()) {
      if (entry.files.has(filePath)) {
        keysToDelete.push(key);
      }
    }

    for (const key of keysToDelete) {
      this.cache.delete(key);
    }

    return keysToDelete.length;
  }

  /**
   * Invalidate all entries.
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * Get cache statistics.
   */
  stats(): { size: number; maxSize: number } {
    // Clean up expired entries before reporting size
    if (this.options.maxSize > 0) {
      const keysToDelete: string[] = [];
      for (const [key, entry] of this.cache.entries()) {
        if (this.isExpired(entry)) {
          keysToDelete.push(key);
        }
      }
      for (const key of keysToDelete) {
        this.cache.delete(key);
      }
    }

    return {
      size: this.options.maxSize === 0 ? 0 : this.cache.size,
      maxSize: this.options.maxSize,
    };
  }
}
