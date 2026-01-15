/**
 * Server management utilities.
 */

import type { ChildProcess } from 'node:child_process';
import { join } from 'node:path';
import { pathExists } from './fs.js';
import { spawnProcess } from './process.js';
import type { WebServerConfig } from '../config/schema.js';

const POLL_INTERVAL = 250;
const DEFAULT_TIMEOUT = 120000;

/**
 * Check if a server is already running at the given URL.
 */
export async function checkServerExists(url: string): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(url, {
      method: 'HEAD',
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    // Accept 2xx, 3xx, 400, 401, 402, 403 (same as Playwright)
    const status = response.status;
    return (
      (status >= 200 && status < 400) ||
      (status >= 400 && status <= 403)
    );
  } catch {
    return false;
  }
}

/**
 * Wait for a server to be ready by polling the URL.
 */
export async function waitForServer(url: string, timeout: number = DEFAULT_TIMEOUT): Promise<void> {
  const startTime = Date.now();

  while (Date.now() - startTime < timeout) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);

      const response = await fetch(url, {
        method: 'HEAD',
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      // Accept 2xx, 3xx, 400, 401, 402, 403 (same as Playwright)
      const status = response.status;
      if (
        (status >= 200 && status < 400) ||
        (status >= 400 && status <= 403)
      ) {
        return;
      }
    } catch {
      // Server not ready yet, continue polling
    }

    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL));
  }

  throw new Error(`Server at ${url} did not become ready within ${timeout}ms`);
}

/**
 * Auto-detect server URL from command and project config files.
 */
export async function detectServerUrl(command: string, projectRoot: string): Promise<string | null> {
  // Extract base command (before first space)
  const baseCommand = command.split(/\s+/)[0];

  // For vite, try to read vite.config.ts/js
  if (baseCommand === 'vite' || baseCommand.includes('vite')) {
    const viteConfigPaths = [
      join(projectRoot, 'vite.config.ts'),
      join(projectRoot, 'vite.config.js'),
      join(projectRoot, 'vite.config.mjs'),
    ];

    for (const configPath of viteConfigPaths) {
      if (pathExists(configPath)) {
        // For now, just return the default vite port
        // TODO: Actually parse the config file to extract server.port
        return 'http://localhost:5173';
      }
    }

    // Default vite port
    return 'http://localhost:5173';
  }

  // For next dev
  if (baseCommand === 'next' && command.includes('dev')) {
    return 'http://localhost:3000';
  }

  // For react-scripts start / Create React App
  if (baseCommand === 'react-scripts' && command.includes('start')) {
    return 'http://localhost:3000';
  }

  // Unknown command, return null
  return null;
}

/**
 * Start a web server and wait for it to be ready.
 */
export async function startWebServer(
  config: WebServerConfig,
  cwd: string,
  targetUrl: string
): Promise<ChildProcess> {
  const { command, timeout = DEFAULT_TIMEOUT } = config;

  // Parse command - if it contains spaces, use shell execution
  const commandHasSpaces = command.trim().includes(' ');
  let child: ChildProcess;

  if (commandHasSpaces) {
    // Use shell execution for commands like "npm run dev"
    const shell = process.platform === 'win32' ? 'cmd.exe' : '/bin/sh';
    const shellFlag = process.platform === 'win32' ? '/c' : '-c';
    child = spawnProcess(shell, [shellFlag, command], {
      cwd,
      stdio: 'inherit',
    });
  } else {
    // Direct execution for simple commands like "vite"
    const executable = command.trim();
    child = spawnProcess(executable, [], {
      cwd,
      stdio: 'inherit',
    });
  }

  // Wait for server to be ready
  await waitForServer(targetUrl, timeout);

  return child;
}
