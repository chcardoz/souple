/**
 * JSON schema for structured prompts.
 */

import { z } from 'zod';

export const ElementSchema = z.object({
  selector: z.string(),
  description: z.string(),
  tagName: z.string(),
  styles: z.record(z.string()),
  tailwindClasses: z.array(z.string()).optional(),
});

export const ComponentSchema = z.object({
  name: z.string(),
  ownerChain: z.array(z.string()),
});

export const FileSchema = z.object({
  path: z.string(),
  line: z.number(),
  confidence: z.number(),
});

export const StructuredPromptSchema = z.object({
  schema: z.literal('souple-v1'),
  element: ElementSchema,
  component: ComponentSchema.optional(),
  instruction: z.string(),
  files: z.array(FileSchema),
  constraints: z.array(z.string()),
});

export type StructuredPrompt = z.infer<typeof StructuredPromptSchema>;
export type ElementInfo = z.infer<typeof ElementSchema>;
export type ComponentSchema = z.infer<typeof ComponentSchema>;
export type FileInfo = z.infer<typeof FileSchema>;
