import { test, expect } from '@playwright/test'

for (const [path, title] of [['/privacy', 'Privacy Policy'], ['/terms', 'Terms']] as const) {
  test(`${path} renders`, async ({ page }) => {
    const res = await page.goto(path)
    expect(res?.status()).toBe(200)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
    await expect(page.getByText('Draft — review before launch')).toBeVisible()
  })
}

test('no horizontal overflow on the landing', async ({ page }) => {
  await page.goto('/')
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(1)
})

test('footer links resolve', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy')
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Contact' })).toHaveAttribute('href', 'mailto:hello@vivie.club')
})

test('lazy-loaded stickers render after scrolling through sections', async ({ page }) => {
  await page.goto('/')
  for (const id of ['#looklab', '#archive', '#style', '#plan', '#stylequiz']) {
    await page.locator(id).scrollIntoViewIfNeeded()
    await page.waitForTimeout(300)
  }
  await expect
    .poll(() => page.locator('main img').evaluateAll((imgs) => (imgs as HTMLImageElement[]).filter((i) => i.complete && i.naturalWidth > 0).length), { timeout: 15_000 })
    .toBeGreaterThanOrEqual(20)
})
