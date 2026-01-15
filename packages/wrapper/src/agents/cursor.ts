/**
 * Cursor editor agent adapter.
 */

import { join } from 'node:path';
import type { CaptureContext } from '@souple/shared';
import { logger } from '../ui/logger.js';
import { writeFileAsync } from '../utils/fs.js';
import { commandExists, spawnAsync } from '../utils/process.js';
import {
  type AgentAdapter,
  type AgentConfig,
  type AgentExecuteResult,
  DEFAULT_AGENT_CONFIG,
} from './adapter.js';

export class CursorAdapter implements AgentAdapter {
  readonly name = 'cursor';
  private config: Required<AgentConfig>;

  constructor(config: AgentConfig = {}) {
    this.config = { ...DEFAULT_AGENT_CONFIG, ...config };
  }

  /**
   * Execute a code edit using Cursor.
   */
  async execute(prompt: string, context: CaptureContext): Promise<AgentExecuteResult> {
    const startTime = performance.now();

    try {
      const available = await this.isAvailable();
      if (!available) {
        return {
          success: false,
          error: 'Cursor CLI not found. Please install Cursor and ensure the CLI is in your PATH.',
        };
      }

      const topCandidate = context.candidates[0];
      if (!topCandidate) {
        return {
          success: false,
          error: 'No source candidates found',
        };
      }

      logger.info(`Opening ${topCandidate.relativePath} in Cursor...`);

      const instructionFile = join(this.config.projectRoot, '.cursor-instruction.md');
      const instructionContent = this.formatInstruction(prompt, context);
      await writeFileAsync(instructionFile, instructionContent);

      await spawnAsync('cursor', [topCandidate.relativePath, '--goto', String(topCandidate.line)], {
        cwd: this.config.projectRoot,
      });

      const duration = performance.now() - startTime;

      return {
        success: true,
        filesModified: [topCandidate.relativePath],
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
   * Check if Cursor CLI is available.
   */
  async isAvailable(): Promise<boolean> {
    return commandExists('cursor');
  }

  /**
   * Format the instruction for Cursor.
   */
  private formatInstruction(prompt: string, context: CaptureContext): string {
    const lines: string[] = [];

    lines.push('# Souple Instruction');
    lines.push('');
    lines.push('## Task');
    lines.push(prompt);
    lines.push('');

    lines.push('## Target Element');
    lines.push(`- Selector: ${context.selector.description}`);
    if (context.component) {
      lines.push(`- Component: <${context.component.name}>`);
    }
    lines.push('');

    lines.push('## Source Files');
    for (const candidate of context.candidates.slice(0, 3)) {
      lines.push(
        `- ${candidate.relativePath}:${candidate.line} (${(candidate.score * 100).toFixed(0)}%)`
      );
    }
    lines.push('');

    if (context.styles.tailwindClasses?.length) {
      lines.push('## Current Styling');
      lines.push('```');
      lines.push(context.styles.tailwindClasses.join(' '));
      lines.push('```');
    }

    return lines.join('\n');
  }
}
