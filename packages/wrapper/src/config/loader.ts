/**
 * Configuration file loader.
 */

import { join } from 'node:path';
import { logger } from '../ui/logger.js';
import { pathExists, readJsonSync } from '../utils/fs.js';
import { type SoupleConfig, SoupleConfigSchema } from './schema.js';

const CONFIG_FILES = ['souple.config.json', '.souple.json', '.souplerc'];

/**
 * Load configuration from file or use defaults.
 */
export function loadConfig(projectRoot: string): SoupleConfig {
  for (const filename of CONFIG_FILES) {
    const configPath = join(projectRoot, filename);

    if (pathExists(configPath)) {
      try {
        const rawConfig = readJsonSync<unknown>(configPath);
        const config = SoupleConfigSchema.parse(rawConfig);
        logger.debug(`Loaded config from ${filename}`);
        return config;
      } catch (error) {
        logger.warning(`Invalid config in ${filename}: ${error}`);
      }
    }
  }

  logger.debug('Using default configuration');
  return SoupleConfigSchema.parse({});
}

/**
 * Get default configuration.
 */
export function getDefaultConfig(): SoupleConfig {
  return SoupleConfigSchema.parse({});
}

/**
 * Merge configurations.
 */
export function mergeConfig(
  base: SoupleConfig,
  override: Partial<SoupleConfig>
): SoupleConfig {
  return {
    sourceMapping: { ...base.sourceMapping, ...override.sourceMapping },
    selectors: { ...base.selectors, ...override.selectors },
    agent: { ...base.agent, ...override.agent },
    capture: { ...base.capture, ...override.capture },
    webServer: override.webServer ?? base.webServer,
  };
}
