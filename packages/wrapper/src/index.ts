/**
 * @souple/wrapper
 * Visual AI-powered code editing through browser capture.
 */

export type { AgentAdapter, AgentConfig, AgentExecuteResult } from './agents/adapter.js';
export { ClaudeCodeAdapter } from './agents/claude-code.js';
export { CursorAdapter } from './agents/cursor.js';
export { getDefaultConfig, loadConfig, mergeConfig } from './config/loader.js';
export type { SoupleConfig } from './config/schema.js';
export { PromptBuilder } from './prompt/builder.js';
export type { StructuredPrompt } from './prompt/schema.js';
export { HttpCache } from './server/cache.js';
export { createCaptureRouter } from './server/capture-api.js';
export { createInjectionScript, injectIntoHtml, isHtmlContent } from './server/injector.js';
export { createBasicProxy, createProxy } from './server/proxy.js';
export {
  ASTIndex,
  CandidateScorer,
  FeatureCache,
  FileWatcher,
  RipgrepSearch,
  SourceMapper,
} from './source-mapper/index.js';
export { printBanner, printDivider, printHelp, printServerInfo } from './ui/banner.js';
export { Logger, logger } from './ui/logger.js';
export { Spinner, withSpinner } from './ui/spinner.js';
export {
  findProjectRoot,
  pathExists,
  pathExistsAsync,
  readFileAsync,
  readJsonAsync,
  writeFileAsync,
  writeJsonAsync,
} from './utils/fs.js';
export { commandExists, execAsync, spawnAsync, spawnProcess } from './utils/process.js';
