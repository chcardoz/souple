/**
 * Hybrid Source Mapper facade.
 * Combines AST indexing with ripgrep search and candidate scoring.
 */

import type { CaptureContext, RobustSelector, SourceCandidate } from '@souple/shared';
import { ASTIndex } from './ast-index.js';
import { CandidateScorer } from './candidate-scorer.js';
import { FeatureCache } from './feature-cache.js';
import { FileWatcher } from './file-watcher.js';
import { RipgrepSearch } from './ripgrep-search.js';

export interface SourceMapperOptions {
  enableAst?: boolean;
  enableRipgrep?: boolean;
  enableCache?: boolean;
  enableFileWatch?: boolean;
}

const DEFAULT_OPTIONS: Required<SourceMapperOptions> = {
  enableAst: true,
  enableRipgrep: true,
  enableCache: true,
  enableFileWatch: true,
};

export class SourceMapper {
  private astIndex: ASTIndex;
  private ripgrep: RipgrepSearch;
  private scorer: CandidateScorer;
  private cache: FeatureCache;
  private watcher: FileWatcher;
  private options: Required<SourceMapperOptions>;
  private ready = false;

  constructor(
    private projectRoot: string,
    options: SourceMapperOptions = {}
  ) {
    this.options = { ...DEFAULT_OPTIONS, ...options };

    this.astIndex = new ASTIndex(projectRoot);
    this.ripgrep = new RipgrepSearch(projectRoot);
    this.scorer = new CandidateScorer();
    this.cache = new FeatureCache();
    this.watcher = new FileWatcher(`${projectRoot}/src`);
  }

  /**
   * Initialize the source mapper.
   */
  async initialize(): Promise<void> {
    if (this.options.enableAst) {
      await this.astIndex.initialize();
    }

    if (this.options.enableFileWatch) {
      this.watcher.start({
        onChange: (path) => this.handleFileChange(path),
        onAdd: (path) => this.handleFileChange(path),
        onUnlink: (path) => this.handleFileRemove(path),
      });
    }

    this.ready = true;
  }

  /**
   * Check if the mapper is ready.
   */
  isReady(): boolean {
    return this.ready;
  }

  /**
   * Find source file candidates for the given capture context.
   */
  async findCandidates(context: CaptureContext): Promise<SourceCandidate[]> {
    if (!this.ready) {
      throw new Error('SourceMapper not initialized');
    }

    const cacheKey = this.buildCacheKey(context);

    if (this.options.enableCache) {
      const cached = this.cache.get(cacheKey);
      if (cached) return cached;
    }

    const candidates: SourceCandidate[] = [];

    if (context.component?.sourceFile) {
      candidates.push({
        file: context.component.sourceFile,
        relativePath: this.relativize(context.component.sourceFile),
        line: context.component.sourceLine ?? 1,
        matchedName: context.component.name,
        snippet: '',
        score: 1.0,
        source: 'fiber',
        scoreBreakdown: {
          selectorMatch: 1.0,
          classIntersection: 0,
          componentMatch: 1.0,
          pathHeuristic: 0,
          textMatch: 0,
        },
      });
    }

    if (this.options.enableAst) {
      candidates.push(...(await this.queryASTIndex(context.selector)));
    }

    if (this.options.enableRipgrep) {
      const ripgrepResults = await this.ripgrepFallback(context);
      candidates.push(...ripgrepResults);
    }

    const scored = this.scorer.score(candidates, context);
    const deduped = this.deduplicate(scored);
    const topCandidates = deduped.slice(0, 5);

    if (this.options.enableCache) {
      this.cache.set(cacheKey, topCandidates, this.extractFileDeps(topCandidates));
    }

    return topCandidates;
  }

  /**
   * Query the AST index based on selector strategy.
   */
  private async queryASTIndex(selector: RobustSelector): Promise<SourceCandidate[]> {
    const candidates: SourceCandidate[] = [];

    if (this.options.enableFileWatch) {
      await this.astIndex.refresh();
    }

    switch (selector.primary.strategy) {
      case 'testid':
        candidates.push(...this.astIndex.findByTestId(selector.primary.value));
        break;
      case 'component':
        candidates.push(...this.astIndex.findByComponent(selector.primary.value));
        break;
      case 'aria-label':
        candidates.push(...this.astIndex.findByAriaLabel(selector.primary.value));
        break;
    }

    for (const fallback of selector.fallbacks) {
      if (fallback.strategy === 'testid') {
        candidates.push(...this.astIndex.findByTestId(fallback.value));
      } else if (fallback.strategy === 'component') {
        candidates.push(...this.astIndex.findByComponent(fallback.value));
      }
    }

    return candidates;
  }

  /**
   * Fallback to ripgrep for candidates AST missed.
   */
  private async ripgrepFallback(context: CaptureContext): Promise<SourceCandidate[]> {
    const queries: string[] = [];

    if (context.selector.primary.strategy === 'testid') {
      queries.push(`data-testid="${context.selector.primary.value}"`);
    }

    if (context.component?.name) {
      queries.push(`<${context.component.name}`);
      queries.push(`function ${context.component.name}`);
    }

    const tailwindClasses = context.styles.tailwindClasses ?? [];
    const uniqueClasses = tailwindClasses.filter(
      (c) => !c.match(/^(p|m|px|py|mx|my|flex|block|w|h)-/)
    );
    if (uniqueClasses.length >= 2 && uniqueClasses.length <= 5) {
      queries.push(uniqueClasses.join(' '));
    }

    if (context.element.textContent && context.element.textContent.length >= 5) {
      queries.push(context.element.textContent.slice(0, 30));
    }

    const results: SourceCandidate[] = [];
    for (const query of queries) {
      const hits = await this.ripgrep.search(query);
      results.push(
        ...hits.map((h) => ({
          ...h,
          source: 'ripgrep' as const,
        }))
      );
    }

    return results;
  }

  /**
   * Deduplicate candidates by file+line.
   */
  private deduplicate(candidates: SourceCandidate[]): SourceCandidate[] {
    const seen = new Map<string, SourceCandidate>();

    for (const candidate of candidates) {
      const key = `${candidate.file}:${candidate.line}`;
      const existing = seen.get(key);

      if (!existing || candidate.score > existing.score) {
        seen.set(key, candidate);
      }
    }

    return [...seen.values()];
  }

  private buildCacheKey(context: CaptureContext): string {
    const selector = context.selector;
    const fallbackKey = selector.fallbacks
      .map((fallback) => `${fallback.strategy}:${fallback.value}`)
      .join('|');
    const componentKey =
      context.component?.sourceFile ?? context.component?.name ?? 'none';
    const capturedAt = context.capturedAt ?? '';

    return `${selector.primary.strategy}:${selector.primary.value}|${fallbackKey}|${componentKey}|${capturedAt}`;
  }

  private extractFileDeps(candidates: SourceCandidate[]): Set<string> {
    return new Set(candidates.map((c) => c.file));
  }

  private relativize(filePath: string): string {
    return filePath.replace(`${this.projectRoot}/`, '');
  }

  private handleFileChange(path: string): void {
    if (this.options.enableAst) {
      this.astIndex.updateFile(path);
    }
    if (this.options.enableCache) {
      this.cache.invalidateFile(path);
    }
  }

  private handleFileRemove(path: string): void {
    if (this.options.enableAst) {
      this.astIndex.removeFile(path);
    }
    if (this.options.enableCache) {
      this.cache.invalidateFile(path);
    }
  }

  /**
   * Shutdown the source mapper.
   */
  async shutdown(): Promise<void> {
    await this.watcher.stop();
  }
}

export { ASTIndex } from './ast-index.js';
export { CandidateScorer } from './candidate-scorer.js';
export { FeatureCache } from './feature-cache.js';
export { FileWatcher } from './file-watcher.js';
export { RipgrepSearch } from './ripgrep-search.js';
