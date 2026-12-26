import { defineConfig } from '@playwright/test';

// Screen-fit check: every screen must fit the landscape sizes the game is played on, with no page
// scroll and no button off-screen. Runs on every publish (see .github/workflows/pages.yml).
//   npm run e2e                      all sizes
//   npm run e2e -- --project=740x360 one size
// Locally a preinstalled Chromium can be used without downloading one: PW_CHROMIUM=/path/to/chrome
const PORT = 5184;
// (+ the two tablet shapes most sold: 7–8" Android tablets about 960×600 and 4:3 tablets like the iPad at 1024×768)
const LANDSCAPE: [number, number][] = [[740, 360], [915, 412], [844, 390], [960, 600], [1024, 768], [1280, 800]];
// small phones as the browser leaves them (address bar on): the game lays them out at 740×360 or
// more and lets the browser scale it down (src/ui/viewport.ts), which needs a mobile viewport
const SMALL: [number, number][] = [[640, 300], [568, 280]];
const executablePath = process.env.PW_CHROMIUM || undefined;

export default defineConfig({
  testDir: '.',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    browserName: 'chromium',
    hasTouch: true,
    locale: 'es-AR',
    trace: 'off',
    serviceWorkers: 'block', // the PWA's offline cache would only get in the way
    screenshot: 'only-on-failure',
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [
    ...LANDSCAPE.map(([width, height]) => ({
      name: `${width}x${height}`,
      testMatch: /fit\.spec\.ts/,
      use: { viewport: { width, height } },
    })),
    ...SMALL.map(([width, height]) => ({
      name: `small-${width}x${height}`,
      testMatch: /fit\.spec\.ts/,
      use: { viewport: { width, height }, isMobile: true },
    })),
    // every screen again with the biggest text size: it must still fit without scrolling
    { name: 'text-844x390', testMatch: /fit\.spec\.ts/, use: { viewport: { width: 844, height: 390 } } },
    { name: 'text-small-568x280', testMatch: /fit\.spec\.ts/, use: { viewport: { width: 568, height: 280 }, isMobile: true } },
    { name: 'back', testMatch: /back\.spec\.ts/, use: { viewport: { width: 844, height: 390 } } },
    // accessibility scan (axe-core) of the main screens
    { name: 'a11y', testMatch: /a11y\.spec\.ts/, use: { viewport: { width: 844, height: 390 } } },
    // sharing: challenge links that another family opens on the web
    { name: 'share', testMatch: /share\.spec\.ts/, use: { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true } },
    // touching the board: two-finger gestures on a part, red (misplaced) parts
    // the end-user review tour (.claude/skills/revision-usuarios): only with REVISION=1
    ...(process.env.REVISION ? [{ name: 'revision', testMatch: /revision\.spec\.ts/, use: { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true } }] : []),
    // recording videos: offered only where the device can (canvas.captureStream + MediaRecorder)
    { name: 'video', testMatch: /video\.spec\.ts/, use: { viewport: { width: 844, height: 390 } } },
    // no touch, no mouse: keyboard and gamepad (the Steam Deck's screen), and the free workshop's measuring tools
    { name: 'keys', testMatch: /keys\.spec\.ts/, use: { viewport: { width: 1280, height: 800 } } },
    { name: 'touch', testMatch: /touch\.spec\.ts/, use: { viewport: { width: 844, height: 390 }, hasTouch: true } },
    { name: 'portrait', testMatch: /portrait\.spec\.ts/, use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    // the offline worker itself (allowed only here)
    { name: 'offline', testMatch: /offline\.spec\.ts/, use: { viewport: { width: 844, height: 390 }, serviceWorkers: 'allow' } },
  ],
  // Tests the production build (what gets published). A dev server would also reload the page
  // mid-test whenever a source file changes. In CI `npm run build` already made dist/, so E2E_SKIP_BUILD=1 serves that.
  webServer: {
    command: process.env.E2E_SKIP_BUILD
      ? `npx vite preview --port ${PORT} --strictPort`
      // a private build folder, so it never clashes with dist/
      : `npx vite build --logLevel warn --outDir e2e/.dist --emptyOutDir && npx vite preview --outDir e2e/.dist --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/`,
    cwd: '..',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
