/**
 * Colored terminal logging utility.
 */

import pc from 'picocolors';

export type LogLevel = 'debug' | 'info' | 'success' | 'warning' | 'error';

export interface LoggerOptions {
  prefix?: string;
  level?: LogLevel;
  silent?: boolean;
}

const LOG_LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  success: 2,
  warning: 3,
  error: 4,
};

class Logger {
  private prefix: string;
  private level: LogLevel;
  private silent: boolean;

  constructor(options: LoggerOptions = {}) {
    this.prefix = options.prefix ?? 'souple';
    this.level = options.level ?? 'info';
    this.silent = options.silent ?? false;
  }

  /**
   * Set the log level.
   */
  setLevel(level: LogLevel): void {
    this.level = level;
  }

  /**
   * Set silent mode.
   */
  setSilent(silent: boolean): void {
    this.silent = silent;
  }

  /**
   * Log a debug message.
   */
  debug(message: string): void {
    this.log('debug', pc.gray(message));
  }

  /**
   * Log an info message.
   */
  info(message: string): void {
    this.log('info', pc.blue(message));
  }

  /**
   * Log a success message.
   */
  success(message: string): void {
    this.log('success', pc.green(message));
  }

  /**
   * Log a warning message.
   */
  warning(message: string): void {
    this.log('warning', pc.yellow(message));
  }

  /**
   * Log an error message.
   */
  error(message: string): void {
    this.log('error', pc.red(message));
  }

  /**
   * Log an event with key-value pairs.
   */
  event(name: string, data: Record<string, string | number>): void {
    if (this.silent || LOG_LEVELS.info < LOG_LEVELS[this.level]) return;

    const prefix = pc.cyan(`[${this.prefix}]`);
    const eventName = pc.bold(pc.white(name));
    const details = Object.entries(data)
      .map(([key, value]) => `${pc.gray(key)}=${pc.white(String(value))}`)
      .join(' ');

    console.log(`${prefix} ${eventName} ${details}`);
  }

  /**
   * Log a step in a process.
   */
  step(current: number, total: number, message: string): void {
    if (this.silent || LOG_LEVELS.info < LOG_LEVELS[this.level]) return;

    const prefix = pc.cyan(`[${this.prefix}]`);
    const step = pc.gray(`[${current}/${total}]`);
    console.log(`${prefix} ${step} ${message}`);
  }

  /**
   * Create a new line.
   */
  newline(): void {
    if (!this.silent) {
      console.log();
    }
  }

  private log(level: LogLevel, message: string): void {
    if (this.silent || LOG_LEVELS[level] < LOG_LEVELS[this.level]) return;

    const prefix = pc.cyan(`[${this.prefix}]`);
    const levelIndicator = this.getLevelIndicator(level);

    console.log(`${prefix} ${levelIndicator} ${message}`);
  }

  private getLevelIndicator(level: LogLevel): string {
    switch (level) {
      case 'debug':
        return pc.gray('●');
      case 'info':
        return pc.blue('●');
      case 'success':
        return pc.green('✓');
      case 'warning':
        return pc.yellow('⚠');
      case 'error':
        return pc.red('✗');
    }
  }
}

export const logger = new Logger();
export { Logger };
