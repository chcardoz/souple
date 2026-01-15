/**
 * Ripgrep-based file search for fallback source mapping.
 */

import { spawn } from 'node:child_process';
import type { ScoreBreakdown, SourceCandidate } from '@souple/shared';
import { commandExists } from '../utils/process.js';

export interface RipgrepMatch {
  file: string;
  line: number;
  column?: number;
  snippet: string;
}

export class RipgrepSearch {
  private ripgrepAvailable: Promise<boolean>;

  constructor(private projectRoot: string) {
    this.ripgrepAvailable = commandExists('rg');
  }

  /**
   * Search for a pattern using ripgrep.
   */
  async search(query: string, maxResults = 20): Promise<Omit<SourceCandidate, 'source'>[]> {
    if (!query || query.length < 2) return [];

    const available = await this.ripgrepAvailable;
    if (!available) return [];

    try {
      const stdout = await this.runRipgrep(
        [
          '--json',
          '--max-count',
          String(maxResults),
          '--type-add',
          'source:*.{ts,tsx,js,jsx}',
          '--type',
          'source',
          '--glob',
          '!node_modules/**',
          '--glob',
          '!dist/**',
          '--glob',
          '!*.test.*',
          '--glob',
          '!*.spec.*',
          '--',
          query,
          '.',
        ],
        4500
      );

      return this.parseOutput(stdout).slice(0, maxResults);
    } catch {
      return [];
    }
  }

  /**
   * Search for multiple patterns and combine results.
   */
  async searchMultiple(queries: string[]): Promise<Omit<SourceCandidate, 'source'>[]> {
    const results = await Promise.all(queries.map((q) => this.search(q, 10)));
    return this.deduplicateResults(results.flat());
  }

  /**
   * Search for exact string match.
   */
  async searchExact(text: string): Promise<Omit<SourceCandidate, 'source'>[]> {
    if (!text || text.length < 2) return [];

    const available = await this.ripgrepAvailable;
    if (!available) return [];

    try {
      const stdout = await this.runRipgrep(
        [
          '--json',
          '--fixed-strings',
          '--max-count',
          '20',
          '--type-add',
          'source:*.{ts,tsx,js,jsx}',
          '--type',
          'source',
          '--glob',
          '!node_modules/**',
          '--glob',
          '!dist/**',
          '--glob',
          '!*.test.*',
          '--glob',
          '!*.spec.*',
          '--',
          text,
          '.',
        ],
        4500
      );

      return this.parseOutput(stdout);
    } catch {
      return [];
    }
  }

  private runRipgrep(args: string[], timeoutMs: number): Promise<string> {
    return new Promise((resolve, reject) => {
      const child = spawn('rg', args, { cwd: this.projectRoot });
      let stdout = '';
      let stderr = '';
      let timedOut = false;

      const timeoutId = setTimeout(() => {
        timedOut = true;
        child.kill('SIGKILL');
      }, timeoutMs);

      child.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      child.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      child.on('error', (error) => {
        clearTimeout(timeoutId);
        reject(error);
      });

      child.on('close', (code) => {
        clearTimeout(timeoutId);

        if (timedOut) {
          reject(new Error('ripgrep timeout'));
          return;
        }

        if (code && code > 1) {
          reject(new Error(stderr.trim() || `ripgrep failed with code ${code}`));
          return;
        }

        resolve(stdout);
      });
    });
  }

  private parseOutput(stdout: string): Omit<SourceCandidate, 'source'>[] {
    const results: Omit<SourceCandidate, 'source'>[] = [];

    for (const line of stdout.split('\n')) {
      if (!line.trim()) continue;

      const match = this.parseMatchLine(line);
      if (match) {
        results.push(match);
      }
    }

    return results;
  }

  private parseMatchLine(line: string): Omit<SourceCandidate, 'source'> | null {
    try {
      const json = JSON.parse(line);

      // Only process 'match' type messages, skip 'begin', 'end', 'summary', etc.
      if (json.type !== 'match') {
        return null;
      }

      const { path, lines, line_number } = json.data;
      const relativePath = this.normalizePath(path.text);
      const file = this.buildAbsolutePath(relativePath);

      return {
        file,
        relativePath,
        line: line_number,
        snippet: lines.text.trim(),
        score: 0.5,
        scoreBreakdown: this.createDefaultBreakdown(),
      };
    } catch {
      // Skip malformed JSON lines
      return null;
    }
  }

  private normalizePath(pathText: string): string {
    let relativePath = pathText;

    // Remove projectRoot if it's included
    if (relativePath.startsWith(this.projectRoot)) {
      relativePath = relativePath.substring(this.projectRoot.length + 1);
    }
    if (relativePath.startsWith('./')) {
      relativePath = relativePath.slice(2);
    }

    // Normalize path separators
    return relativePath.replace(/\\/g, '/');
  }

  private buildAbsolutePath(relativePath: string): string {
    return relativePath.startsWith('/')
      ? relativePath
      : `${this.projectRoot}/${relativePath}`;
  }

  private deduplicateResults(
    results: Omit<SourceCandidate, 'source'>[]
  ): Omit<SourceCandidate, 'source'>[] {
    const seen = new Map<string, Omit<SourceCandidate, 'source'>>();

    for (const result of results) {
      const key = `${result.file}:${result.line}`;
      const existing = seen.get(key);

      if (!existing || result.score > existing.score) {
        seen.set(key, result);
      }
    }

    return [...seen.values()];
  }

  private createDefaultBreakdown(): ScoreBreakdown {
    return {
      selectorMatch: 0,
      classIntersection: 0,
      componentMatch: 0,
      pathHeuristic: 0,
      textMatch: 0.5,
    };
  }
}
