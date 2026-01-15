/**
 * Claude Code agent adapter.
 */

import type { CaptureContext } from '@souple/shared';
import { logger } from '../ui/logger.js';
import { commandExists, spawnAsync } from '../utils/process.js';
import {
  type AgentAdapter,
  type AgentConfig,
  type AgentExecuteResult,
  DEFAULT_AGENT_CONFIG,
} from './adapter.js';

export class ClaudeCodeAdapter implements AgentAdapter {
  readonly name = 'claude-code';
  private config: Required<AgentConfig>;

  constructor(config: AgentConfig = {}) {
    this.config = { ...DEFAULT_AGENT_CONFIG, ...config };
  }

  /**
   * Execute a code edit using Claude Code CLI.
   */
  async execute(prompt: string, context: CaptureContext): Promise<AgentExecuteResult> {
    const startTime = performance.now();

    try {
      const available = await this.isAvailable();
      if (!available) {
        return {
          success: false,
          error: 'Claude Code CLI not found. Install with: npm install -g @anthropic/claude-code',
        };
      }

      logger.info('Spawning Claude Code...');

      const filesContext = context.candidates
        .slice(0, 3)
        .map((c) => `${c.relativePath}:${c.line}`)
        .join(', ');

      const fullPrompt = `${prompt}\n\nLikely files: ${filesContext}`;

      const { code } = await spawnAsync('claude', ['--print', '-p', fullPrompt], {
        cwd: this.config.projectRoot,
        onStdout: (data) => process.stdout.write(data),
        onStderr: (data) => process.stderr.write(data),
      });

      const duration = performance.now() - startTime;

      if (code !== 0) {
        return {
          success: false,
          error: `Claude Code exited with code ${code}`,
          duration,
        };
      }

      return {
        success: true,
        filesModified: context.candidates.slice(0, 3).map((c) => c.relativePath),
        duration,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        duration: performance.now() - startTime,
      };
    }
  }

  /**
   * Check if Claude Code CLI is available.
   */
  async isAvailable(): Promise<boolean> {
    return commandExists('claude');
  }
}
