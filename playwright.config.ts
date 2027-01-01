import { defineConfig, devices } from '@playwright/test';
// Runs the built app against an empty database in memory and a stand-in for Neon Auth, so it never touches real records.
const PORT = 4398, AUTH = 4399, url = `http://localhost:${PORT}`, auth = `http://127.0.0.1:${AUTH}/neondb/auth`;
export default defineConfig({
  testDir: 'e2e', globalSetup: './e2e/warm.ts', outputDir: '.data/e2e', fullyParallel: true, workers: 2, timeout: 60_000, expect: { timeout: 10_000 }, reporter: [['list']],
  use: { baseURL: url, channel: process.env.CI ? undefined : 'msedge', timezoneId: 'Asia/Kathmandu', contextOptions: { reducedMotion: 'reduce' }, locale: 'en-GB', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [{ name: 'desktop', use: { viewport: { width: 1360, height: 900 } } }, { name: 'phone', use: { ...devices['Pixel 7'], channel: process.env.CI ? undefined : 'msedge' } }],
  webServer: [
    { command: `node tests/help/neon-auth.ts ${AUTH} ${url}`, url: `${auth}/ok`, reuseExistingServer: false },
    { command: `npx next start -p ${PORT}`, url: `${url}/login`, reuseExistingServer: false, env: { PROOFOS_DATA: 'memory://', DATABASE_URL: '', SIGNUP_CODE: '', NEON_AUTH_BASE_URL: auth, ANTHROPIC_API_KEY: '', ANTHROPIC_PROFILE: '' } },
  ],
});
