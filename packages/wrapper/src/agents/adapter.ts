/**
 * Agent adapter interface for code editing.
 */

import type { CaptureContext } from '@souple/shared';

export interface AgentExecuteResult {
  success: boolean;
  filesModified?: string[];
  error?: string;
  duration?: number;
}

/**
 * Interface for agent adapters.
 */
export interface AgentAdapter {
  /**
   * Name of the agent.
   */
  readonly name: string;

  /**
   * Execute a code edit request.
   */
  execute(prompt: string, context: CaptureContext): Promise<AgentExecuteResult>;

  /**
   * Check if the agent is available.
   */
  isAvailable(): Promise<boolean>;
}

export interface AgentConfig {
  timeout?: number;
  projectRoot?: string;
}

export const DEFAULT_AGENT_CONFIG: Required<AgentConfig> = {
  timeout: 90000,
  projectRoot: process.cwd(),
};
