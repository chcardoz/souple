/**
 * Configuration types for Souple Wrapper.
 */

import type { SelectorStrategy } from './selector.js';


export interface SourceMappingConfig {
  /** Enable AST indexing (recommended) */
  astIndex: boolean;

  /** Additional file globs to index */
  include?: string[];

  /** File globs to exclude */
  exclude?: string[];
}

export interface SelectorsConfig {
  /** Enable React fiber integration */
  reactFiber: boolean;

  /** Preferred selector strategies (order matters) */
  strategies: SelectorStrategy[];
}

export interface AgentConfig {
  /** Agent type to use */
  type: 'claude-code' | 'cursor';

  /** Timeout in milliseconds */
  timeout: number;
}

export interface CaptureConfig {
  /** Include screenshot in context */
  screenshot: boolean;

  /** Screenshot quality (0-1) */
  screenshotQuality: number;

  /** Max DOM snippet depth */
  domSnippetDepth: number;
}

export interface WebServerConfig {
  /** Command to start the dev server (e.g., "vite", "npm run dev") */
  command: string;

  /** URL to check for server readiness (optional, will be auto-detected if not provided) */
  url?: string;

  /** Reuse existing server if already running (default: !process.env.CI) */
  reuseExistingServer?: boolean;

  /** Timeout in milliseconds to wait for server (default: 120000) */
  timeout?: number;
}

export interface SoupleConfig {
  /** Source mapping configuration */
  sourceMapping: SourceMappingConfig;

  /** Selector strategy configuration */
  selectors: SelectorsConfig;

  /** Agent configuration */
  agent: AgentConfig;

  /** Capture options */
  capture: CaptureConfig;

  /** Web server configuration */
  webServer?: WebServerConfig;
}

export const DEFAULT_CONFIG: SoupleConfig = {
  sourceMapping: {
    astIndex: true,
    include: ['src/**/*.{ts,tsx,js,jsx}'],
    exclude: ['**/*.test.*', '**/*.spec.*', '**/node_modules/**'],
  },
  selectors: {
    reactFiber: true,
    strategies: ['testid', 'aria-role', 'component', 'text', 'semantic', 'css'],
  },
  agent: {
    type: 'claude-code',
    timeout: 90000,
  },
  capture: {
    screenshot: true,
    screenshotQuality: 0.8,
    domSnippetDepth: 3,
  },
};
