import { expect, type Page } from '@playwright/test'

export const zone = async (page: Page, name: 'User' | 'Tools' | 'Case file') => {
  const z = page.getByRole('group', { name: 'Show' })
  if (await z.isVisible()) await z.getByRole('button', { name }).click()
}
export const openPage = async (page: Page, tool: string, name: string) => {
  await zone(page, 'Tools')
  await page.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name: tool }).click()
  const select = page.locator('.pages-select select')
  if (await select.isVisible()) await select.selectOption({ label: name })
  else await page.locator('.pages').getByRole('button', { name, exact: true }).click()
}
export const press = async (page: Page, text: string | RegExp) => { await zone(page, 'User'); await page.locator('.options').getByRole('button', { name: text }).click() }
export const tab = async (page: Page, name: string) => { await zone(page, 'Tools'); await page.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name }).click() }
export const run = async (page: Page, line: string) => { await tab(page, 'Command prompt'); const i = page.getByLabel('Command', { exact: true }); await i.fill(line); await i.press('Enter') }

/** Works NET-02, a laptop that joined the guest Wi-Fi, and closes it with a proper note. */
export async function solveGuestWifi(page: Page) {
  await press(page, 'Acknowledge and set expectations'); await press(page, /Did anything change/); await press(page, /Which Wi-Fi network name/)
  await run(page, 'ipconfig'); await expect(page.locator('.screen')).toContainText('10.50.0.87')
  await openPage(page, "User's PC", 'Open an app'); await page.getByRole('button', { name: 'Browser: intranet' }).click()
  await zone(page, 'Case file'); const file = page.getByRole('region', { name: 'Case file' })
  await file.getByLabel('Most likely cause').selectOption({ label: 'He is connected to the guest Wi-Fi' }); await file.getByRole('radio', { name: 'Certain' }).check(); await file.getByRole('button', { name: 'Record theory' }).click()
  await openPage(page, "User's PC", 'Network settings')
  await page.getByRole('button', { name: 'Connect…' }).click(); await page.getByLabel('Wi-Fi network').selectOption('KV-Corp'); await page.locator('.act-form').getByRole('button').first().click()
  await openPage(page, "User's PC", 'Open an app'); await page.getByRole('button', { name: 'S: drive (file share)' }).click(); await expect(page.locator('.result')).toBeVisible()
  await press(page, 'Explain the fix in plain language'); await press(page, /to try again now/); await expect(page.getByRole('log')).toContainText('You just saved my pitch')
  await zone(page, 'Case file')
  await file.getByLabel('Impact').selectOption('3'); await file.getByLabel('Urgency').selectOption('1')
  for (const [l, v] of [['Symptom', 'Intranet and S: drive unreachable from the boardroom'], ['Root cause', 'Laptop had joined the guest Wi-Fi'], ['Action taken', 'Connected the laptop to KV-Corp Wi-Fi'], ['Verification', 'S: drive opens and the user confirmed']]) await file.getByRole('textbox', { name: l }).fill(v)
  await file.getByLabel('Cause from the list').selectOption({ label: 'He is connected to the guest Wi-Fi' })
  await file.getByRole('button', { name: 'Resolve ticket' }).click()
}
export const noOverflow = async (page: Page, where: string) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), where).toBeLessThanOrEqual(0)
/** Content that is cut off without a way to scroll to it. Playwright can scroll such areas, but a person can't. */
export const noClipping = async (page: Page, where: string) => expect(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.workspace, .workspace *')].filter((e) => !e.closest('.sr') && e.offsetHeight > 0 && ['hidden', 'clip'].includes(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1).map((e) => e.className)), where).toEqual([])
export const ROUTES = ['', 'tickets', 'shift', 'review', 'interview', 'skills', 'roadmap', 'kb', 'kb/dns', 'settings', 'ticket/NET-02']
