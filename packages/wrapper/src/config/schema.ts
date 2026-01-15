/**
 * Configuration schema using Zod.
 */

import { z } from 'zod';

export const SourceMappingConfigSchema = z.object({
  astIndex: z.boolean().default(true),
  include: z.array(z.string()).optional(),
  exclude: z.array(z.string()).optional(),
});

export const SelectorStrategySchema = z.enum([
  'testid',
  'aria-role',
  'aria-label',
  'component',
  'text',
  'semantic',
  'id',
  'css',
]);

export const SelectorsConfigSchema = z.object({
  reactFiber: z.boolean().default(true),
  strategies: z
    .array(SelectorStrategySchema)
    .default(['testid', 'aria-role', 'component', 'text', 'semantic', 'css']),
});

export const AgentTypeSchema = z.enum(['claude-code', 'cursor']);

export const AgentConfigSchema = z.object({
  type: AgentTypeSchema.default('claude-code'),
  timeout: z.number().default(90000),
});

export const CaptureConfigSchema = z.object({
  screenshot: z.boolean().default(true),
  screenshotQuality: z.number().min(0).max(1).default(0.8),
  domSnippetDepth: z.number().default(3),
});

export const WebServerConfigSchema = z.object({
  command: z.string(),
  url: z.string().url().optional(),
  reuseExistingServer: z.boolean().optional(),
  timeout: z.number().optional(),
});

export const SoupleConfigSchema = z.object({
  sourceMapping: SourceMappingConfigSchema.default({}),
  selectors: SelectorsConfigSchema.default({}),
  agent: AgentConfigSchema.default({}),
  capture: CaptureConfigSchema.default({}),
  webServer: WebServerConfigSchema.optional(),
});

export type SourceMappingConfig = z.infer<typeof SourceMappingConfigSchema>;
export type SelectorsConfig = z.infer<typeof SelectorsConfigSchema>;
export type AgentConfig = z.infer<typeof AgentConfigSchema>;
export type CaptureConfig = z.infer<typeof CaptureConfigSchema>;
export type WebServerConfig = z.infer<typeof WebServerConfigSchema>;
export type SoupleConfig = z.infer<typeof SoupleConfigSchema>;
