import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { noOverflow, openPage, press, ROUTES, solveGuestWifi, zone } from './helpers'

let problems: string[]; let outside: string[]
test.beforeEach(async ({ page, baseURL }) => {
  problems = []; outside = []
  page.on('pageerror', (e) => problems.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()) })
  page.on('request', (r) => { if (!r.url().startsWith(new URL(baseURL ?? '').origin) && !/^(data|blob):/.test(r.url())) outside.push(r.url()) })
})
test.afterEach(() => { expect(problems, 'no errors in the console').toEqual([]); expect(outside, 'no requests to other sites').toEqual([]) })

test('a beginner takes the first ticket, solves it and sees the result everywhere', async ({ page }) => {
  await page.goto('./'); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your first shift starts here')
  await page.getByRole('link', { name: 'Take this ticket' }).click(); await expect(page).toHaveURL(/ticket\/NET-02/)
  await page.getByRole('button', { name: 'Start guided' }).click(); await expect(page.getByText(/know yet that somebody is helping/)).toBeAttached()
  await solveGuestWifi(page)
  await expect(page).toHaveURL(/debrief/); await expect(page.locator('.big')).toHaveCount(0)
  await page.getByRole('radio', { name: /Which network it is on/ }).check(); await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.locator('.big')).toHaveText(/9\d%|100%/); await expect(page.getByText('Solid understanding.')).toBeVisible(); await expect(page.getByRole('heading', { name: 'Your note and a model note' })).toBeVisible()
  await page.goto('#/'); await page.reload(); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Service desk'); await expect(page.getByText('1 of 2')).toBeVisible(); await expect(page.getByRole('heading', { name: 'Closed recently' })).toBeVisible()
  await page.goto('#/skills'); await expect(page.getByRole('meter', { name: 'Wi-Fi' })).not.toHaveAttribute('aria-valuenow', '0')
})

test('work in progress survives a reload', async ({ page }) => {
  await page.goto('#/ticket/NET-02'); await page.getByRole('button', { name: 'Start independent' }).click()
  await page.getByLabel(/^Ask Thabo/).fill('When did it start?'); await page.keyboard.press('Enter'); await expect(page.getByRole('log')).toContainText('When I walked in here')
  await openPage(page, "User's PC", 'Event Viewer'); await page.waitForTimeout(1000); await page.reload()
  await zone(page, 'User'); await expect(page.getByRole('log')).toContainText('When I walked in here'); await zone(page, 'Tools'); await expect(page.getByRole('heading', { name: 'Event Viewer' })).toBeVisible()
})

test('a mock shift runs, pauses, ends on time and gives a report', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-15T10:00:00') }); await page.goto('#/shift')
  await page.getByRole('button', { name: 'Start the shift' }).click(); await expect(page.getByRole('button', { name: 'Take ticket' })).toHaveCount(1)
  await page.clock.runFor(30_000); await expect(page.getByRole('button', { name: 'Take ticket' })).toHaveCount(2)
  await page.getByRole('button', { name: 'Pause' }).click(); const at = await page.getByRole('timer').textContent(); await page.clock.runFor(60_000); await expect(page.getByRole('timer')).toHaveText(at ?? ''); await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Take ticket' }).nth(1).click(); await expect(page.getByRole('timer')).toBeVisible(); await press(page, 'Acknowledge and set expectations')
  await zone(page, 'Case file'); await expect(page.getByText('Coach')).toHaveCount(0); await expect(page.getByRole('button', { name: /hint/i })).toHaveCount(0)
  await page.clock.runFor(900_000); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Shift report'); await expect(page.getByRole('meter', { name: 'Order of work' })).toHaveAttribute('aria-valuenow', '100')
  await page.getByRole('button', { name: 'Plan another shift' }).click(); await expect(page.getByRole('heading', { name: 'Past shifts' })).toBeVisible()
})

test('progress can be exported, reset and restored', async ({ page }) => {
  await page.goto('#/interview'); await page.getByRole('button', { name: 'Compare with a model answer' }).click(); await page.getByRole('button', { name: 'Good', exact: true }).click(); await expect(page.getByText(/^1 of \d+ answered/)).toBeVisible()
  await page.goto('#/settings'); await page.getByRole('radio', { name: 'Dark' }).check(); await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export progress' }).click()]); const path = await file.path(); expect(JSON.parse(await readFile(path, 'utf8')).progress.v).toBe(1)
  await page.getByRole('button', { name: 'Reset progress' }).click(); await page.getByRole('button', { name: 'Yes, delete everything' }).click(); await expect(page.getByText('Progress reset.')).toBeVisible()
  await page.goto('#/interview'); await expect(page.getByText(/^0 of \d+ answered/)).toBeVisible(); await page.goto('#/settings')
  const input = page.locator('input[type=file]'); await input.setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') }); await expect(page.getByText('no progress from this simulator')).toBeVisible()
  await input.setInputFiles(path); await expect(page.getByText('Progress restored.')).toBeVisible(); await page.goto('#/interview'); await expect(page.getByText(/^1 of \d+ answered/)).toBeVisible()
})

test('a due review question comes back and is rescheduled', async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem('helpdesk-sim.progress')) localStorage.setItem('helpdesk-sim.progress', JSON.stringify({ v: 1, cards: { 'sc:NET-02': { id: 'sc:NET-02', due: 1, interval: 1, ease: 2.3, reps: 1, lapses: 0 } } })) })
  await page.goto('#/review'); await page.getByRole('radio', { name: /Which network it is on/ }).check(); await page.getByRole('button', { name: 'Check answer' }).click(); await page.getByRole('button', { name: 'Good' }).click()
  await expect(page.getByRole('heading', { name: 'Nothing is due' })).toBeVisible()
})

test('the main path works with the keyboard alone', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Desktop keyboard flow')
  await page.goto('./'); await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); await page.keyboard.press('Tab'); await expect(page.getByRole('button', { name: 'Skip to content' })).toBeFocused()
  await page.keyboard.press('Enter'); await page.keyboard.press('Tab'); await expect(page.getByRole('link', { name: 'Take this ticket' })).toBeFocused(); await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused(); await page.keyboard.press('Tab'); await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('NET-02'); await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await page.getByLabel(/^Ask Thabo/).focus(); await page.keyboard.type('which wifi are you on'); await page.keyboard.press('Enter'); await expect(page.getByRole('log')).toContainText('KV-Guest')
  await page.getByRole('button', { name: 'Command prompt' }).focus(); await page.keyboard.press('Enter'); await page.getByLabel('Command', { exact: true }).focus(); await page.keyboard.type('ping 10.50.0.1'); await page.keyboard.press('Enter'); await expect(page.locator('.screen')).toContainText('Reply from'); await page.keyboard.press('ArrowUp'); await expect(page.getByLabel('Command', { exact: true })).toHaveValue('ping 10.50.0.1')
})

test('no page scrolls sideways at any width', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Sizes are set here')
  for (const width of [320, 390, 768, 1024, 1366, 1920]) { await page.setViewportSize({ width, height: 800 }); for (const r of ROUTES) { await page.goto(`#/${r}`); await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); await noOverflow(page, `${r} at ${width}`) } }
  await page.goto('#/ticket/NET-02'); await page.getByRole('button', { name: 'Start guided' }).click()
  for (const width of [320, 390, 768, 1024, 1366, 1920]) { await page.setViewportSize({ width, height: 800 }); for (const n of ['Services', 'Event Viewer', 'Network settings', 'Task Manager']) { await openPage(page, "User's PC", n); await noOverflow(page, `${n} at ${width}`) } await zone(page, 'Case file'); if (width > 1200) expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight), `no empty space below the workspace at ${width}`).toBeLessThanOrEqual(0) }
})

test('going back after closing a ticket shows a fresh start, not the old attempt', async ({ page }) => {
  await page.goto('#/tickets'); await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); await page.goto('#/ticket/NET-02'); await page.getByRole('button', { name: 'Start guided' }).click(); await solveGuestWifi(page); await expect(page).toHaveURL(/debrief/)
  await page.getByRole('radio').first().check(); await page.getByRole('button', { name: 'Check answer' }).click(); await expect(page.locator('.big')).toBeVisible()
  await page.goto('#/ticket/NET-02'); await expect(page.getByRole('button', { name: 'Start guided' })).toBeVisible(); await expect(page.getByRole('log')).toHaveCount(0)
})

test('two windows don\'t undo each other\'s work', async ({ page, context }) => {
  await page.goto('#/ticket/NET-02'); await page.getByRole('button', { name: 'Start guided' }).click()
  const other = await context.newPage(); await other.goto('#/interview'); await other.getByRole('button', { name: 'Compare with a model answer' }).click(); await other.getByRole('button', { name: 'Good', exact: true }).click(); await expect(other.getByText(/^1 of \d+ answered/)).toBeVisible()
  await page.bringToFront(); await solveGuestWifi(page); await expect(page).toHaveURL(/debrief/); await page.getByRole('radio').first().check(); await page.getByRole('button', { name: 'Check answer' }).click(); await expect(page.locator('.big')).toBeVisible()
  await page.goto('#/interview'); await expect(page.getByText(/^1 of \d+ answered/)).toBeVisible(); await page.reload(); await expect(page.getByText(/^1 of \d+ answered/)).toBeVisible()
  await other.goto('#/skills'); await other.reload(); await expect(other.getByRole('meter', { name: 'Wi-Fi' })).not.toHaveAttribute('aria-valuenow', '0')
})
