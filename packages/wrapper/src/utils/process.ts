/**
 * Process execution utilities.
 */

import { type ChildProcess, exec, type SpawnOptions, spawn } from 'node:child_process';
import { promisify } from 'node:util';

const execPromise = promisify(exec);

export interface ExecOptions {
  cwd?: string;
  timeout?: number;
  maxBuffer?: number;
  env?: NodeJS.ProcessEnv;
}

export interface ExecResult {
  stdout: string;
  stderr: string;
}

/**
 * Execute a command and return stdout/stderr.
 */
export async function execAsync(command: string, options: ExecOptions = {}): Promise<ExecResult> {
  const { cwd, timeout = 30000, maxBuffer = 1024 * 1024 * 10, env } = options;

  const result = await execPromise(command, {
    cwd,
    timeout,
    maxBuffer,
    env: { ...process.env, ...env },
  });

  return {
    stdout: result.stdout,
    stderr: result.stderr,
  };
}

export interface SpawnAsyncOptions extends SpawnOptions {
  onStdout?: (data: string) => void;
  onStderr?: (data: string) => void;
}

/**
 * Spawn a process and return a promise.
 */
export function spawnAsync(
  command: string,
  args: string[],
  options: SpawnAsyncOptions = {}
): Promise<{ code: number | null; signal: NodeJS.Signals | null }> {
  const { onStdout, onStderr, ...spawnOptions } = options;

  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      ...spawnOptions,
      stdio: ['inherit', 'pipe', 'pipe'],
    });

    child.stdout?.on('data', (data) => {
      onStdout?.(data.toString());
    });

    child.stderr?.on('data', (data) => {
      onStderr?.(data.toString());
    });

    child.on('error', reject);

    child.on('close', (code, signal) => {
      resolve({ code, signal });
    });
  });
}

/**
 * Spawn a process and return the child process.
 */
export function spawnProcess(
  command: string,
  args: string[],
  options: SpawnOptions = {}
): ChildProcess {
  return spawn(command, args, {
    ...options,
    stdio: options.stdio ?? 'inherit',
  });
}

/**
 * Check if a command exists.
 */
export async function commandExists(command: string): Promise<boolean> {
  try {
    const whichCmd = process.platform === 'win32' ? 'where' : 'which';
    await execAsync(`${whichCmd} ${command}`);
    return true;
  } catch {
    return false;
  }
}
