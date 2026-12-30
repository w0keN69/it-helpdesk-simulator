import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { openPage, ROUTES, solveGuestWifi, tab, zone } from './helpers'

const audit = async (page: Page, where: string) => {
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
    await page.getByRole('button', { name: /^Remove/ }).first().click(); await audit(page, 'after an action'); await tab(page, 'Knowledge base'); await audit(page, 'knowledge base in ticket'); await zone(page, 'Case file'); await audit(page, 'case file')
    await page.getByRole('button', { name: 'Start again' }).isVisible(); page.on('dialog', (d) => void d.accept()); await page.getByRole('button', { name: 'Start again' }).click(); await page.getByRole('button', { name: 'Start guided' }).click()
    await solveGuestWifi(page); await audit(page, 'recall'); await page.getByRole('radio').first().check(); await page.getByRole('button', { name: 'Check answer' }).click(); await expect(page.locator('.big')).toBeVisible(); await audit(page, 'debrief')
  })
}
test('shift pages pass axe', async ({ page }) => {
  await page.goto('#/shift'); await page.getByRole('button', { name: 'Start the shift' }).click(); await audit(page, 'queue'); await page.getByRole('button', { name: 'Take ticket' }).click(); await audit(page, 'shift ticket')
  page.on('dialog', (d) => void d.accept()); await page.goto('#/shift'); await page.getByRole('button', { name: 'End shift' }).click(); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Shift report'); await audit(page, 'report')
})
