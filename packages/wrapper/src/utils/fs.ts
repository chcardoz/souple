/**
 * Filesystem utilities.
 */

import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

/**
 * Check if a path exists.
 */
export function pathExists(path: string): boolean {
  return existsSync(path);
}

/**
 * Check if a path exists (async).
 */
export async function pathExistsAsync(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

/**
 * Read a file synchronously.
 */
export function readFileSync_(path: string): string {
  return readFileSync(path, 'utf-8');
}

/**
 * Read a file asynchronously.
 */
export async function readFileAsync(path: string): Promise<string> {
  return readFile(path, 'utf-8');
}

/**
 * Write a file synchronously, creating directories if needed.
 */
export function writeFileSync_(path: string, content: string): void {
  const dir = dirname(path);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  writeFileSync(path, content, 'utf-8');
}

/**
 * Write a file asynchronously, creating directories if needed.
 */
export async function writeFileAsync(path: string, content: string): Promise<void> {
  const dir = dirname(path);
  if (!(await pathExistsAsync(dir))) {
    await mkdir(dir, { recursive: true });
  }
  await writeFile(path, content, 'utf-8');
}

/**
 * Check if a path is a directory.
 */
export function isDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Find the project root by looking for package.json.
 */
export function findProjectRoot(startDir: string = process.cwd()): string | null {
  let current = resolve(startDir);

  while (current !== '/') {
    if (existsSync(join(current, 'package.json'))) {
      return current;
    }
    current = dirname(current);
  }

  return null;
}

/**
 * Read and parse a JSON file.
 */
export function readJsonSync<T>(path: string): T {
  const content = readFileSync(path, 'utf-8');
  return JSON.parse(content) as T;
}

/**
 * Read and parse a JSON file (async).
 */
export async function readJsonAsync<T>(path: string): Promise<T> {
  const content = await readFile(path, 'utf-8');
  return JSON.parse(content) as T;
}

/**
 * Write an object as JSON to a file.
 */
export function writeJsonSync(path: string, data: unknown, pretty = true): void {
  const content = pretty ? JSON.stringify(data, null, 2) : JSON.stringify(data);
  writeFileSync_(path, content);
}

/**
 * Write an object as JSON to a file (async).
 */
export async function writeJsonAsync(path: string, data: unknown, pretty = true): Promise<void> {
  const content = pretty ? JSON.stringify(data, null, 2) : JSON.stringify(data);
  await writeFileAsync(path, content);
}

/**
 * List files in a directory.
 */
export async function listFiles(dir: string): Promise<string[]> {
  return readdir(dir);
}
