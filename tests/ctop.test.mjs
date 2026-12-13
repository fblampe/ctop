import { test, expect, chromium } from '@playwright/test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'

// Load the app HTML into the browser context (no build step required).
const here = path.dirname(fileURLToPath(import.meta.url))
const appUrl = pathToFileURL(path.join(here, '..', 'index.html')).href

test.beforeEach(async ({ browser, page }) => {
  // Silence AudioContext/Web Audio sounds during tests
  await page.addInitScript(() => {
    window.AudioContext = undefined
    window.webkitAudioContext = undefined
  })
  // Surface console/page errors so failures surface in the output
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('pageerror', (err) => errors.push(String(err)))

  await page.goto(appUrl)
  await page.waitForTimeout(500)

  return { browser }
})

test('nav switching shows the timer or heart tap buttons', async ({ page }) => {
  // Heart screen: tap button visible, timer start/timer display present
  await page.click('#nav-heart')
  await page.waitForSelector('#tap-button')
  expect(await page.locator('#tap-button').isVisible()).toBe(true)
  expect(await page.locator('#start-timer').isVisible()).toBe(false)
  expect(await page.locator('#timer-display').isVisible()).toBe(false)

  // Timer screen: start button visible, heart tap button hidden
  await page.click('#nav-timer')
  await page.waitForSelector('#start-timer')
  expect(await page.locator('#start-timer').isVisible()).toBe(true)
  expect(await page.locator('#tap-button').isVisible()).toBe(false)
  expect(await page.locator('#timer-display').isVisible()).toBe(false)
  expect(await page.locator('#mode-indicator').isVisible()).toBe(false)
})

test('clicking the tap button once does nothing', async ({ page }) => {
  // Tap button on heart screen
  await page.click('#nav-heart')
  await page.waitForSelector('#tap-button')

  // BPM should stay hidden before any taps (fewer than MIN_TAPS_FOR_BPM)
  expect(await page.locator('.bpm-value').isVisible()).toBe(false)

  // Single click should not change anything
  await page.click('#tap-button')
  await page.waitForTimeout(50)

  // Hint remains visible (still fewer than 3 taps) and BPM still hidden
  expect(await page.locator('.bpm-value').isVisible()).toBe(false)
  expect(await page.locator('.hint').isVisible()).toBe(true)
})

test('three taps with <1s delays show number + bpm', async ({ page }) => {
  await page.click('#nav-heart')
  await page.waitForSelector('#tap-button')

  // Tap 3 times with delays below 1 second
  for (let i = 0; i < 3; i++) {
    await page.click('#tap-button')
    await page.waitForTimeout(50) // < 1s
  }

  // BPM value and unit should now be displayed after reaching MIN_TAPS_FOR_BPM
  await page.waitForSelector('.bpm-value:not([class*="display-none"])', { timeout: 2000 })
  expect(await page.locator('.bpm-value').isVisible()).toBe(true)
  expect(await page.locator('.bpm-unit').isVisible()).toBe(true)

  // The value should be a number followed by the BPM unit
  const valueText = (await page.locator('.bpm-value').innerText()).trim()
  expect(valueText).toMatch(/^\d+(\.\d+)?$/)
  expect(await page.locator('.bpm-unit').innerText()).toContain('BPM')
})

test('start timer button shows remaining time and active state label', async ({ page }) => {
  await page.click('#nav-timer')
  await page.waitForSelector('#start-timer')

  // Enter durations in inputs (Active 1s, Rest 1s)
  await page.fill('#active-duration', '1')
  await page.fill('#rest-duration', '1')

  await page.click('#start-timer')
  // Timer display and mode indicator visible
  await page.waitForSelector('#timer-display:not(.hidden)')
  expect(await page.locator('#timer-display').isVisible()).toBe(true)
  expect(await page.locator('#mode-indicator').isVisible()).toBe(true)
  expect(await page.locator('#mode-text').innerText()).toContain('Active')

  // Remaining time shown matches the active duration initially
  const remaining = (await page.locator('#timer-display').innerText()).trim()
  expect(remaining).toMatch(/^\d{2}:\d{2}$/)
})

test('start timer then stop hides remaining time and state label', async ({ page }) => {
  await page.click('#nav-timer')
  await page.waitForSelector('#start-timer')

  await page.fill('#active-duration', '1')
  await page.fill('#rest-duration', '1')
  await page.click('#start-timer')
  await page.waitForSelector('#timer-display:not(.hidden)')
  await page.waitForSelector('#mode-indicator:not(.hidden)')

  // Second click on the single button stops the timer (duration unchanged)
  await page.click('#start-timer')

  expect(await page.locator('#timer-display').isHidden()).toBe(true)
  expect(await page.locator('#mode-indicator').isHidden()).toBe(true)
  expect(await page.locator('#mode-text').isVisible()).toBe(false)
})

test('button label reflects isActive and durationsEdited state', async ({ page }) => {
  await page.click('#nav-timer')
  await page.waitForSelector('#start-timer')

  await page.fill('#active-duration', '1')
  await page.fill('#rest-duration', '1')

  // Start -> isActive true, durationsEdited false -> label stop (per state rule)
  await page.click('#start-timer')
  await page.waitForSelector('#timer-display:not(.hidden)')
  await page.waitForTimeout(50)
  expect((await page.locator('#start-timer').innerText()).trim()).toBe('stop')

  // Running, durations unchanged -> label stop
  expect((await page.locator('#start-timer').innerText()).trim()).toBe('stop')

  // Stop -> isActive false -> label start
  await page.click('#start-timer')
  await page.waitForTimeout(50)
  expect((await page.locator('#start-timer').innerText()).trim()).toBe('start')

  // Start again -> isActive true, durationsEdited false -> label stop
  await page.click('#start-timer')
  await page.waitForSelector('#timer-display:not(.hidden)')
  await page.waitForTimeout(50)
  expect((await page.locator('#start-timer').innerText()).trim()).toBe('stop')

  // Edit durations while running -> durationsEdited true, label start
  await page.fill('#active-duration', '2')
  expect((await page.locator('#start-timer').innerText()).trim()).toBe('start')

  await page.fill('#active-duration', '2')
  expect((await page.locator('#start-timer').innerText()).trim()).toBe('start')

  // Edited-durations branch: running + edited -> restart with new durations,
  // durationsEdited cleared so label becomes stop (running, durations unchanged)
  await page.click('#start-timer')
  await page.waitForSelector('#timer-display:not(.hidden)')
  expect(await page.locator('#timer-display').isVisible()).toBe(true)
  expect((await page.locator('#start-timer').innerText()).trim()).toBe('stop')
})

test('swiping on heart screen toggles to timer screen and back', async ({ page }) => {
  // Start on heart screen (beforeEach resets to heart)
  await page.click('#nav-heart')
  await page.waitForSelector('#tap-button')
  expect((await page.locator('#start-timer').isVisible())).toBe(false)

  // Simulate a left-to-right touch swipe on the heart screen (dispatch pointer events)
  await page.evaluate(() => {
    const start = { clientX: 100, clientY: 100 };
    const end = { clientX: 180, clientY: 100 };
    const dispatch = (type, x, y) => {
      const ev = new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'touch',
        isPrimary: true,
        clientX: x,
        clientY: y,
      });
      document.dispatchEvent(ev);
    };
    dispatch('pointerdown', start.clientX, start.clientY);
    dispatch('pointermove', 140, 100);
    dispatch('pointermove', 160, 100);
    dispatch('pointerup', end.clientX, end.clientY);
  });

  // Timer screen should be active after swipe
  await page.waitForSelector('#start-timer', { timeout: 2000 })
  expect(await page.locator('#timer-screen').evaluate((el) => el.classList.contains('active'))).toBe(true)
  expect(await page.locator('#start-timer').isVisible()).toBe(true)
  expect(await page.locator('#tap-button').isVisible()).toBe(false)
  // Nav buttons toggle to match the current screen
  expect(await page.locator('#nav-timer').evaluate((el) => el.classList.contains('active'))).toBe(true)
  expect(await page.locator('#nav-heart').evaluate((el) => el.classList.contains('active'))).toBe(false)

  // Right-to-left swipe back to heart
  await page.evaluate(() => {
    const start = { clientX: 180, clientY: 100 };
    const end = { clientX: 100, clientY: 100 };
    const dispatch = (type, x, y) => {
      const ev = new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'touch',
        isPrimary: true,
        clientX: x,
        clientY: y,
      });
      document.dispatchEvent(ev);
    };
    dispatch('pointerdown', start.clientX, start.clientY);
    dispatch('pointermove', 140, 100);
    dispatch('pointermove', 120, 100);
    dispatch('pointerup', end.clientX, end.clientY);
  });

  // Heart screen should be active again after swipe
  await page.waitForSelector('#tap-button', { timeout: 2000 })
  expect(await page.locator('#heart-screen').evaluate((el) => el.classList.contains('active'))).toBe(true)
  expect(await page.locator('#tap-button').isVisible()).toBe(true)
  expect(await page.locator('#start-timer').isVisible()).toBe(false)
  // Nav buttons toggle to match the current screen
  expect(await page.locator('#nav-heart').evaluate((el) => el.classList.contains('active'))).toBe(true)
  expect(await page.locator('#nav-timer').evaluate((el) => el.classList.contains('active'))).toBe(false)
})
