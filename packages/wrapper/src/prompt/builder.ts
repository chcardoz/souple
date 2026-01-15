/**
 * Structured prompt builder for agent instructions.
 */

import type { CaptureContext, ComputedStyleDiff } from '@souple/shared';
import type { StructuredPrompt } from './schema.js';

export class PromptBuilder {
  /**
   * Build a structured prompt from capture context.
   */
  build(context: CaptureContext): StructuredPrompt {
    return {
      schema: 'souple-v1',
      element: {
        selector: context.selector.description,
        description: this.buildElementDescription(context),
        tagName: context.element.tagName,
        styles: this.extractRelevantStyles(context.styles),
        tailwindClasses: context.styles.tailwindClasses,
      },
      component: context.component
        ? {
            name: context.component.name,
            ownerChain: context.component.ownerChain,
          }
        : undefined,
      instruction: context.instruction,
      files: context.candidates.slice(0, 3).map((c) => ({
        path: c.relativePath,
        line: c.line,
        confidence: Math.round(c.score * 100),
      })),
      constraints: this.buildConstraints(context),
    };
  }

  /**
   * Convert structured prompt to natural language.
   */
  toNaturalLanguage(prompt: StructuredPrompt): string {
    const lines: string[] = [];

    lines.push('## Task');
    lines.push(prompt.instruction);
    lines.push('');

    lines.push('## Target Element');
    lines.push(`- **Selector:** ${prompt.element.selector}`);
    lines.push(`- **Element:** <${prompt.element.tagName}>`);
    if (prompt.component) {
      lines.push(`- **Component:** <${prompt.component.name}>`);
      if (prompt.component.ownerChain.length) {
        lines.push(`- **Parent Components:** ${prompt.component.ownerChain.join(' > ')}`);
      }
    }
    lines.push('');

    if (prompt.element.tailwindClasses?.length) {
      lines.push('## Current Styling');
      lines.push('```css');
      lines.push(prompt.element.tailwindClasses.join(' '));
      lines.push('```');
      lines.push('');
    }

    lines.push('## Likely Source Files');
    for (const file of prompt.files) {
      lines.push(`- ${file.path}:${file.line} (${file.confidence}% confidence)`);
    }
    lines.push('');

    if (prompt.constraints.length) {
      lines.push('## Constraints');
      for (const constraint of prompt.constraints) {
        lines.push(`- ${constraint}`);
      }
    }

    return lines.join('\n');
  }

  /**
   * Convert to JSON string.
   */
  toJson(prompt: StructuredPrompt): string {
    return JSON.stringify(prompt, null, 2);
  }

  private buildElementDescription(context: CaptureContext): string {
    const parts: string[] = [];

    parts.push(context.selector.description);

    if (context.element.textContent) {
      parts.push(`containing "${context.element.textContent.slice(0, 50)}"`);
    }

    return parts.join(' ');
  }

  private extractRelevantStyles(styles: ComputedStyleDiff): Record<string, string> {
    const relevant: Record<string, string> = {};

    const designStyles = [
      'backgroundColor',
      'color',
      'fontSize',
      'fontWeight',
      'padding',
      'margin',
      'borderRadius',
      'border',
      'boxShadow',
    ];

    for (const key of designStyles) {
      const value = (styles as Record<string, unknown>)[key];
      if (typeof value === 'string' && value) {
        relevant[key] = value;
      }
    }

    return relevant;
  }

  private buildConstraints(context: CaptureContext): string[] {
    const constraints: string[] = [];

    constraints.push('Only edit files under src/');
    constraints.push('Prefer Tailwind utilities over custom CSS');

    if (context.styles.tailwindClasses?.length) {
      constraints.push('Maintain existing Tailwind class patterns');
    }

    if (context.component) {
      constraints.push(`Keep changes within <${context.component.name}> component`);
    }

    return constraints;
  }
}
