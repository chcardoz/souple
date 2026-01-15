/**
 * File watcher for cache invalidation.
 */

import chokidar, { type FSWatcher } from 'chokidar';

export type FileChangeEvent = 'add' | 'change' | 'unlink';

export interface FileChangeHandler {
  onAdd?: (path: string) => void;
  onChange?: (path: string) => void;
  onUnlink?: (path: string) => void;
}

export interface FileWatcherOptions {
  ignored?: string | RegExp | ((path: string) => boolean);
  awaitWriteFinish?: boolean | { stabilityThreshold?: number; pollInterval?: number };
}

const DEFAULT_OPTIONS: FileWatcherOptions = {
  ignored: /node_modules|\.git|dist/,
  awaitWriteFinish: {
    stabilityThreshold: 100,
    pollInterval: 50,
  },
};

export class FileWatcher {
  private watcher: FSWatcher | null = null;
  private handlers: FileChangeHandler = {};

  constructor(
    private watchPath: string,
    private options: FileWatcherOptions = {}
  ) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  /**
   * Start watching for file changes.
   */
  start(handlers: FileChangeHandler): void {
    if (this.watcher) {
      return;
    }

    this.handlers = handlers;

    this.watcher = chokidar.watch(this.watchPath, {
      ignored: this.options.ignored,
      ignoreInitial: true,
      awaitWriteFinish: this.options.awaitWriteFinish,
      persistent: true,
    });

    this.watcher
      .on('add', (path) => this.handlers.onAdd?.(path))
      .on('change', (path) => this.handlers.onChange?.(path))
      .on('unlink', (path) => this.handlers.onUnlink?.(path));
  }

  /**
   * Stop watching for file changes.
   */
  async stop(): Promise<void> {
    if (this.watcher) {
      await this.watcher.close();
      this.watcher = null;
    }
  }

  /**
   * Check if the watcher is active.
   */
  isWatching(): boolean {
    return this.watcher !== null;
  }

  /**
   * Add a path to watch.
   */
  add(path: string): void {
    this.watcher?.add(path);
  }

  /**
   * Remove a path from watching.
   */
  unwatch(path: string): void {
    this.watcher?.unwatch(path);
  }
}
