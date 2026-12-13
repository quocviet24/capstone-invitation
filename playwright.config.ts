import { defineConfig } from '@playwright/test';

const edge = process.env.PLAYWRIGHT_CHANNEL === 'msedge';
export default defineConfig({
  testDir: './tests/e2e',
  testIgnore: '**/*.firebase.spec.ts',
  outputDir: 'test-results/browser',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    contextOptions: { reducedMotion: 'reduce' },
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium', ...(edge ? { channel: 'msedge' } : {}) } },
    ...(edge ? [] : [{ name: 'webkit', use: { browserName: 'webkit' as const } }]),
  ],
  webServer: {
    command: 'npm run dev -- --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173/',
    reuseExistingServer: false,
    timeout: 30000,
    env: {
      VITE_FIREBASE_MODE: 'local',
      VITE_FIREBASE_API_KEY: '',
      VITE_FIREBASE_APP_ID: '',
      VITE_FIREBASE_AUTH_DOMAIN: '',
      VITE_FIREBASE_PROJECT_ID: '',
    },
  },
});
