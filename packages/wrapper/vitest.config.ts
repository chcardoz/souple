import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['__tests__/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: ['__tests__/**', 'dist/**', 'node_modules/**'],
    },
  },
  resolve: {
    conditions: ['node', 'import', 'default'],
  },
});
