import { existsSync } from 'node:fs';

/**
 * Loads `.env` into process.env, using Node's built-in loader (no dotenv dependency).
 * Variables already set in the environment win over the file.
 * main.ts imports this first, so it runs before any module reads process.env.
 */
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}
