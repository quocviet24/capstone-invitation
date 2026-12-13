import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.firebase.spec.ts',
  outputDir: 'test-results/firebase',
  timeout: 75000,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4174',
    contextOptions: { reducedMotion: 'reduce' },
    trace: 'retain-on-failure',
    browserName: 'chromium',
    ...(process.env.PLAYWRIGHT_CHANNEL === 'msedge' ? { channel: 'msedge' } : {}),
  },
  webServer: {
    command: 'npm run dev -- --port 4174 --strictPort',
    url: 'http://127.0.0.1:4174/',
    reuseExistingServer: false,
    timeout: 30000,
    env: { VITE_FIREBASE_MODE: 'emulator' },
  },
});
