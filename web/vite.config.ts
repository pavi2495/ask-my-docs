import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// The Nest API, started with `npm run start:dev` in the repo root.
const apiTarget = process.env.API_URL ?? 'http://localhost:3000';

export default defineConfig({
  plugins: [react()],
  server: {
    // Same-origin requests in development: no CORS setup on the API.
    proxy: { '/chat': apiTarget },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    restoreMocks: true,
  },
});
