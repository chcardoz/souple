/**
 * Souple Wrapper CLI.
 */

import { Command } from 'commander';
import express from 'express';
import type { AgentAdapter } from './agents/adapter.js';
import { ClaudeCodeAdapter } from './agents/claude-code.js';
import { CursorAdapter } from './agents/cursor.js';
import { loadConfig, mergeConfig } from './config/loader.js';
import type { SoupleConfig } from './config/schema.js';
import { createCaptureRouter } from './server/capture-api.js';
import { createProxy } from './server/proxy.js';
import { SourceMapper } from './source-mapper/index.js';
import { printBanner, printServerInfo } from './ui/banner.js';
import { logger } from './ui/logger.js';
import { Spinner } from './ui/spinner.js';
import { findProjectRoot } from './utils/fs.js';
import {
  checkServerExists,
  detectServerUrl,
  startWebServer,
} from './utils/server.js';
import type { ChildProcess } from 'node:child_process';

const VERSION = '0.1.0';

/**
 * Determine target URL from CLI argument, config, or auto-detection.
 */
async function determineTargetUrl(
  target: string | undefined,
  config: SoupleConfig,
  projectRoot: string
): Promise<string> {
  if (target) {
    return target;
  }
  if (config.webServer?.url) {
    return config.webServer.url;
  }
  if (config.webServer) {
    const detectedUrl = await detectServerUrl(config.webServer.command, projectRoot);
    if (!detectedUrl) {
      logger.error(
        `Cannot auto-detect server URL for command "${config.webServer.command}". Please provide a URL in config.webServer.url or via CLI argument.`
      );
      process.exit(1);
    }
    return detectedUrl;
  }
  logger.error(
    'Target URL is required. Provide it via CLI argument, config.webServer.url, or configure config.webServer.command for auto-detection.'
  );
  process.exit(1);
}

/**
 * Handle web server startup and return the process if started.
 */
async function handleWebServer(
  config: SoupleConfig,
  targetUrl: string,
  projectRoot: string,
  spinner: Spinner
): Promise<ChildProcess | null> {
  if (!config.webServer) {
    return null;
  }

  const reuseExistingServer = config.webServer.reuseExistingServer ?? !process.env.CI;

  if (reuseExistingServer) {
    const serverExists = await checkServerExists(targetUrl);
    if (serverExists) {
      logger.info(`Using existing server at ${targetUrl}`);
      return null;
    }
  }

  spinner.start(`Starting dev server at ${targetUrl}...`);
  try {
    const childProcess = await startWebServer(config.webServer, projectRoot, targetUrl);
    spinner.succeed('Dev server ready');
    return childProcess;
  } catch (error) {
    spinner.fail('Failed to start dev server');
    logger.error(String(error));
    process.exit(1);
  }
}

interface CliOptions {
  port: number;
  agent: 'claude-code' | 'cursor';
  ast: boolean;
  debug: boolean;
}

const program = new Command();

program
  .name('souple')
  .description('Visual AI-powered code editing')
  .version(VERSION)
  .argument('[target]', 'Target URL to proxy')
  .option('-p, --port <number>', 'Port to run the proxy server', '3100')
  .option('-a, --agent <type>', 'Agent to use (claude-code, cursor)', 'claude-code')
  .option('--no-ast', 'Disable AST indexing')
  .option('-d, --debug', 'Enable debug logging')
  .action(async (target: string | undefined, options: CliOptions) => {
    const port = Number(options.port);

    if (options.debug) {
      logger.setLevel('debug');
    }

    printBanner(VERSION);

    const projectRoot = findProjectRoot() ?? process.cwd();
    logger.debug(`Project root: ${projectRoot}`);

    const fileConfig = loadConfig(projectRoot);
    const config = mergeConfig(fileConfig, {
      sourceMapping: { astIndex: options.ast },
      agent: { type: options.agent },
    } as Partial<typeof fileConfig>);

    const spinner = new Spinner();

    const targetUrl = await determineTargetUrl(target, config, projectRoot);
    const devServerProcess = await handleWebServer(config, targetUrl, projectRoot, spinner);

    spinner.start('Initializing source mapper...');
    const sourceMapper = new SourceMapper(projectRoot, {
      enableAst: config.sourceMapping.astIndex,
    });

    try {
      await sourceMapper.initialize();
      spinner.succeed('Source mapper ready');
    } catch (error) {
      spinner.fail('Failed to initialize source mapper');
      logger.error(String(error));
      process.exit(1);
    }

    let agentAdapter: AgentAdapter;
    const agentConfig = { projectRoot, timeout: config.agent.timeout ?? 90000 };
    if (config.agent.type === 'cursor') {
      agentAdapter = new CursorAdapter(agentConfig);
    } else {
      agentAdapter = new ClaudeCodeAdapter(agentConfig);
    }

    const available = await agentAdapter.isAvailable();
    if (!available) {
      logger.warning(
        `${agentAdapter.name} is not available. Edits will be logged but not applied.`
      );
    } else {
      logger.success(`Using ${agentAdapter.name} agent`);
    }

    const app = express();

    app.use(express.json({ limit: '10mb' }));

    const captureRouter = createCaptureRouter({ sourceMapper, agentAdapter });
    app.use('/api', captureRouter);

    const clientScriptUrl = `http://localhost:${port}/__souple__/client.js`;
    const serverUrl = `http://localhost:${port}`;

    app.get('/__souple__/client.js', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript');
      res.send(`
        console.log('[souple] Client loaded');
        window.__SOUPLE_SERVER__ = "${serverUrl}";
      `);
    });

    const proxy = createProxy({
      target: targetUrl,
      serverUrl,
      clientScriptUrl,
    });

    app.use('/', proxy);

    const server = app.listen(port, () => {
      printServerInfo(port, targetUrl);
    });

    const shutdown = async () => {
      logger.newline();
      logger.info('Shutting down...');

      // Kill dev server process if we started it
      if (devServerProcess) {
        logger.debug('Killing dev server process...');
        devServerProcess.kill();
      }

      await sourceMapper.shutdown();
      server.close();

      process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  });

program.parse();
