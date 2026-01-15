/**
 * LRU cache for HTTP responses.
 */

import { LRUCache } from 'lru-cache';

export interface CacheEntry {
  contentType: string;
  body: Buffer;
  timestamp: number;
}

export interface HttpCacheOptions {
  maxSize?: number;
  ttl?: number;
}

const DEFAULT_OPTIONS: Required<HttpCacheOptions> = {
  maxSize: 100,
  ttl: 1000 * 60 * 5, // 5 minutes
};

export class HttpCache {
  private cache: LRUCache<string, CacheEntry>;

  constructor(options: HttpCacheOptions = {}) {
    const opts = { ...DEFAULT_OPTIONS, ...options };

    this.cache = new LRUCache<string, CacheEntry>({
      max: opts.maxSize,
      ttl: opts.ttl,
    });
  }

  /**
   * Get a cached response.
   */
  get(key: string): CacheEntry | undefined {
    return this.cache.get(key);
  }

  /**
   * Set a cached response.
   */
  set(key: string, entry: CacheEntry): void {
    this.cache.set(key, entry);
  }

  /**
   * Check if a key exists.
   */
  has(key: string): boolean {
    return this.cache.has(key);
  }

  /**
   * Delete a cached response.
   */
  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  /**
   * Clear all cached responses.
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * Get cache statistics.
   */
  stats(): { size: number; maxSize: number } {
    return {
      size: this.cache.size,
      maxSize: DEFAULT_OPTIONS.maxSize,
    };
  }

  /**
   * Create a cache key from URL.
   */
  static createKey(url: string): string {
    return url;
  }
}
