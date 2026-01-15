/**
 * ASCII art banner for CLI.
 */

import pc from 'picocolors';

const BANNER = `
   _____ _                 _        _____       _             _
  / ____| |               | |      |_   _|     | |           | |
 | |    | | __ _ _   _  __| | ___    | |  _ __ | |_ ___ _ __ | |_
 | |    | |/ _\` | | | |/ _\` |/ _ \\   | | | '_ \\| __/ _ \\ '_ \\| __|
 | |____| | (_| | |_| | (_| |  __/  _| |_| | | | ||  __/ | | | |_
  \\_____|_|\\__,_|\\__,_|\\__,_|\\___| |_____|_| |_|\\__\\___|_| |_|\\__|
`;

/**
 * Print the startup banner.
 */
export function printBanner(version?: string): void {
  console.log(pc.cyan(BANNER));

  if (version) {
    console.log(pc.gray(`  Version ${version}`));
  }

  console.log(pc.gray('  Visual AI-powered code editing'));
  console.log();
}

/**
 * Print server startup info.
 */
export function printServerInfo(port: number, targetUrl: string): void {
  console.log(pc.green('  Server started:'));
  console.log();
  console.log(`  ${pc.gray('Local:')}    ${pc.cyan(`http://localhost:${port}`)}`);
  console.log(`  ${pc.gray('Target:')}   ${pc.white(targetUrl)}`);
  console.log();
  console.log(pc.gray('  Press Ctrl+C to stop'));
  console.log();
}

/**
 * Print a divider line.
 */
export function printDivider(): void {
  console.log(pc.gray(`  ${'─'.repeat(60)}`));
}

/**
 * Print help text.
 */
export function printHelp(): void {
  console.log(pc.white('  Usage:'));
  console.log();
  console.log(pc.gray('    souple [options] <target-url>'));
  console.log();
  console.log(pc.white('  Options:'));
  console.log();
  console.log(
    `    ${pc.cyan('-p, --port')}      ${pc.gray('Port to run the proxy server (default: 3100)')}`
  );
  console.log(
    `    ${pc.cyan('-a, --agent')}     ${pc.gray('Agent to use: claude-code, cursor (default: claude-code)')}`
  );
  console.log(`    ${pc.cyan('--no-ast')}        ${pc.gray('Disable AST indexing')}`);
  console.log(`    ${pc.cyan('-v, --version')}   ${pc.gray('Show version')}`);
  console.log(`    ${pc.cyan('-h, --help')}      ${pc.gray('Show help')}`);
  console.log();
  console.log(pc.white('  Examples:'));
  console.log();
  console.log(pc.gray('    souple http://localhost:3000'));
  console.log(pc.gray('    souple -p 8080 http://localhost:5173'));
  console.log(pc.gray('    souple --agent cursor http://localhost:3000'));
  console.log();
}
