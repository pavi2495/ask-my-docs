import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    exclude: ['**/node_modules/**', 'web/**'],
    include: ['**/*.e2e-spec.ts'],
  },
});
