# ctop - Health Tools App

## What it is
Single-page vanilla JS app (no build system). Two screens:
- **Heart Rate**: Tap-based BPM estimator using inter-beat interval averaging
- **Timer**: Alternating active/rest interval timer with audio feedback

Run directly via `file:///path/to/index.html` or open `index.html` in a browser.

## Important behavior
State resets on tab navigation to prevent stale timers/heart rate. Use `resetHeartRate()` and `resetTimer()` APIs when switching screens.

## Commands
- **Run**: Open `index.html` in a browser (no npm/node needed)
- **Start timer**: Configure durations in inputs, click "Start Timer"
- **Get BPM**: Tap the heart button ≥3 times; reading appears after 3 intervals
- **Test**: `npm test` runs Playwright tests for app functionality (clicking tabs, tap counting, timer start/reset/state toggle)

## Testing
- Playwright is the test runner (installed as a dev dependency).
- Tests load `index.html` directly in a browser context (no build step) and reset to the heart screen in `beforeEach`.
- Run `npx playwright install chromium` to install the browser if missing.
- `.gitignore` excludes `node_modules/` and `test-results/`.

## Structure
- `app.js`: IIFE with state object, heart rate logic, timer loop, navigation handlers
- `index.html`: Entry point with screen sections and nav buttons
- `styles.css`: Responsive mobile-first layout (no framework)
- PWA files (same folder):
  - `manifest.json`: app metadata + theme/icons
  - `icon.svg`: app icon
  - `icon-192.png`: 192x192 PNG icon
  - `sw.js`: cache-add-on-install service worker with stale-while-revalidate
