/**
 * Terminal spinner wrapper using ora.
 */

import ora, { type Ora, type Options as OraOptions } from 'ora';
import pc from 'picocolors';

export interface SpinnerOptions {
  text?: string;
  color?: OraOptions['color'];
  prefix?: string;
}

export class Spinner {
  private ora: Ora;
  private prefix: string;

  constructor(options: SpinnerOptions = {}) {
    this.prefix = options.prefix ?? 'souple';
    this.ora = ora({
      text: options.text,
      color: options.color ?? 'cyan',
      prefixText: pc.cyan(`[${this.prefix}]`),
    });
  }

  /**
   * Start the spinner with optional text.
   */
  start(text?: string): this {
    this.ora.start(text);
    return this;
  }

  /**
   * Stop the spinner with success.
   */
  succeed(text?: string): this {
    this.ora.succeed(text);
    return this;
  }

  /**
   * Stop the spinner with failure.
   */
  fail(text?: string): this {
    this.ora.fail(text);
    return this;
  }

  /**
   * Stop the spinner with warning.
   */
  warn(text?: string): this {
    this.ora.warn(text);
    return this;
  }

  /**
   * Stop the spinner with info.
   */
  info(text?: string): this {
    this.ora.info(text);
    return this;
  }

  /**
   * Stop the spinner.
   */
  stop(): this {
    this.ora.stop();
    return this;
  }

  /**
   * Update the spinner text.
   */
  text(text: string): this {
    this.ora.text = text;
    return this;
  }

  /**
   * Update the spinner color.
   */
  color(color: OraOptions['color']): this {
    this.ora.color = color ?? 'cyan';
    return this;
  }

  /**
   * Check if the spinner is spinning.
   */
  isSpinning(): boolean {
    return this.ora.isSpinning;
  }
}

/**
 * Create a spinner with a task.
 */
export async function withSpinner<T>(
  text: string,
  task: () => Promise<T>,
  options: SpinnerOptions = {}
): Promise<T> {
  const spinner = new Spinner({ ...options, text });
  spinner.start();

  try {
    const result = await task();
    spinner.succeed();
    return result;
  } catch (error) {
    spinner.fail();
    throw error;
  }
}
