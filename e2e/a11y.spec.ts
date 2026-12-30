import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { noClipping, noOverflow, openPage, press, ROUTES, run, solveGuestWifi, tab, zone } from './helpers'

const audit = async (page: Page, where: string) => {
  // axe measures overlap where the page happens to be scrolled. From the top, the tab bar that sticks covers nothing.
  await page.evaluate(() => window.scrollTo(0, 0))
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze()
  expect(r.violations.map((v) => `${where}: ${v.id} (${v.impact}) ${v.nodes.slice(0, 3).map((n) => `${n.target.join(' ')} ${n.failureSummary?.split('\n')[1] ?? ''}`).join(' | ')}`)).toEqual([])
}
for (const scheme of ['light', 'dark'] as const) {
  test(`pages pass axe in ${scheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
    for (const r of ROUTES) { await page.goto(`#/${r}`); await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); await audit(page, `${r || 'desk'}`) }
  })
  test(`a ticket passes axe from start to debrief in ${scheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' }); await page.goto('#/ticket/NET-02'); await page.getByRole('button', { name: 'Start guided' }).click(); await audit(page, 'talk')
    for (const n of ['Services', 'Task Manager', 'Printers']) { await openPage(page, "User's PC", n); await audit(page, n) }
    await page.getByRole('button', { name: /^Remove/ }).first().click(); await audit(page, 'after an action'); await tab(page, 'Knowledge base'); await audit(page, 'knowledge base in ticket'); await zone(page, 'Case file'); await audit(page, 'case file'); await page.getByRole('button', { name: 'Resolve ticket' }).click(); await audit(page, 'case file with errors')
    await page.getByRole('button', { name: 'Start again', exact: true }).click(); await audit(page, 'question before starting again'); await page.getByRole('button', { name: 'Yes, start again' }).click(); await page.getByRole('button', { name: 'Start guided' }).click()
    await solveGuestWifi(page); await audit(page, 'recall'); await page.getByRole('radio').first().check(); await page.getByRole('button', { name: 'Check answer' }).click(); await expect(page.locator('.big')).toBeVisible(); await audit(page, 'debrief')
  })
}
test('shift pages pass axe', async ({ page }) => {
  await page.goto('#/shift'); await page.getByRole('button', { name: 'Start the shift' }).click(); await audit(page, 'queue'); await page.getByRole('button', { name: 'Take ticket' }).click(); await audit(page, 'shift ticket')
  await page.goto('#/shift'); await page.getByRole('button', { name: 'End shift' }).click(); await page.getByRole('button', { name: 'Yes, end the shift' }).click(); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Shift report'); await audit(page, 'report')
})

// Sizes that a zoomed window or a phone with an open keyboard really gives you. Playwright scrolls to a control before it
// clicks, and fails if the control can't be brought into view or something covers it.
for (const [width, height, what] of [[1093, 614, '125% zoom'], [683, 384, '200% zoom'], [320, 256, '400% zoom'], [390, 664, 'small phone'], [844, 390, 'phone on its side'], [1280, 480, 'low, wide window'], [1366, 620, 'laptop with browser bars']] as const) {
  test(`every part of a ticket can be reached at ${width}x${height} (${what})`, async ({ page }) => {
    await page.setViewportSize({ width, height }); await page.goto('#/ticket/NET-02'); await page.getByRole('button', { name: 'Start guided' }).click()
    await noClipping(page, what); await press(page, /to try again now/); await expect(page.getByRole('log')).toContainText('Please try it again now')
    await openPage(page, "User's PC", 'Services'); await page.locator('.view').getByRole('button').last().click(); await expect(page.locator('.result, .act-form').first()).toBeAttached()
    await run(page, 'ipconfig /all'); await expect(page.locator('.screen')).toContainText('10.50.0.87')
    await zone(page, 'Case file'); await page.getByText('Hand over to another team').click(); await page.getByRole('button', { name: 'Escalate ticket' }).click(); await expect(page.getByLabel('Impact')).toBeFocused()
    await noOverflow(page, what)
  })
}
test('focus is never lost when a control disappears', async ({ page }) => {
  const focus = () => page.evaluate(() => document.activeElement?.tagName !== 'BODY' ? (document.activeElement as HTMLElement).innerText.trim() || document.activeElement?.tagName : 'nothing')
  await page.goto('#/ticket/NET-02'); await page.getByRole('button', { name: 'Start guided' }).click(); await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await openPage(page, "User's PC", 'Network settings'); const connect = page.getByRole('button', { name: 'Connect…' }); await connect.click(); await expect(page.getByLabel('Wi-Fi network')).toBeFocused(); await page.keyboard.press('Escape'); await expect(connect).toBeFocused()
  await connect.click(); await page.getByLabel('Wi-Fi network').selectOption('KV-Guest'); await page.locator('.act-form').getByRole('button').first().click(); expect(await focus()).not.toBe('nothing')
  await openPage(page, "User's PC", 'Printers'); await page.getByRole('button', { name: /^Remove/ }).first().click(); expect(await focus()).not.toBe('nothing')
  await tab(page, 'Knowledge base'); await page.locator('.view .linkish').first().click(); await expect(page.locator('.view h3').first()).toBeFocused(); await page.getByRole('button', { name: 'Back to search' }).click(); await expect(page.getByRole('heading', { name: 'Knowledge base' })).toBeFocused()
  await zone(page, 'Case file'); const hint = page.getByRole('button', { name: /^Show/ }).and(page.locator('.hints button')); while (await hint.count()) await hint.click(); await expect(page.locator('.hints li').last()).toBeFocused()
})
test('holding Enter does not confirm a risky action', async ({ page }) => {
  await page.goto('#/ticket/NET-02'); await page.getByRole('button', { name: 'Start guided' }).click(); await press(page, 'Acknowledge and set expectations')
  const again = page.getByRole('button', { name: 'Start again', exact: true }); await again.focus()
  for (let i = 0; i < 5; i++) await page.keyboard.down('Enter')
  await page.keyboard.up('Enter'); await expect(page.getByRole('dialog')).toBeVisible(); await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await page.keyboard.press('Escape'); await expect(page.getByRole('dialog')).toBeHidden(); await expect(again).toBeFocused(); await zone(page, 'User'); await expect(page.locator('.msg.tech')).toHaveCount(1)
})
test('a shift can be slowed down, extended and paused without losing typed text', async ({ page }) => {
  await page.clock.install(); await page.goto('#/shift'); await page.getByRole('radio', { name: 'Relaxed, half speed' }).check(); await expect(page.getByText('30 minutes, 3 tickets')).toBeVisible()
  await page.getByRole('button', { name: 'Start the shift' }).click(); await expect(page.getByRole('heading', { level: 1 })).toBeFocused(); await page.getByRole('button', { name: 'Take ticket' }).first().click()
  await zone(page, 'User'); await page.locator('#ask').fill('Half a question'); await page.getByRole('button', { name: 'Pause' }).click(); await expect(page.locator('#ask')).toBeHidden(); await page.getByRole('button', { name: 'Continue the shift' }).click(); await expect(page.locator('#ask')).toHaveValue('Half a question'); await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await expect(page.getByText(/^30 min left/)).toBeVisible(); await page.clock.runFor(26 * 60_000); await expect(page.getByText('Five minutes left in this shift')).toBeAttached(); await page.getByRole('button', { name: 'Add 5 minutes' }).click(); await expect(page.getByText(/^9 min left/)).toBeVisible()
})
