import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173',
    // Кэш service worker мешал бы проверкам; он включён только в e2e/offline.spec.ts.
    serviceWorkers: 'block',
    viewport: { width: 1280, height: 760 },
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  webServer: [
    { command: 'npm run build && npm run preview -- --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: false },
    // Страница e2e/play: панели паузы и итога отдельно от экрана игры.
    { command: 'npx vite --port 4174 --strictPort', url: 'http://localhost:4174/e2e/play/index.html', reuseExistingServer: false },
  ],
});
