import { test, expect } from '@playwright/test'

test('archive filter dims other categories', async ({ page }) => {
  await page.goto('/#archive')
  await page.getByRole('button', { name: 'Bags' }).click()
  const dimmed = page.locator('[data-testid="archive-card"][data-dimmed="true"]')
  await expect(dimmed).toHaveCount(9)
})

test('swipe buttons rotate the top card', async ({ page }) => {
  await page.goto('/#looklab')
  const top = page.locator('[data-testid="swipe-card"]').last()
  await expect(top).toContainText('ITEM_001')
  await page.getByRole('button', { name: /keep/i }).click()
  await expect(page.locator('[data-testid="swipe-card"]').last()).toContainText('ITEM_002')
})

test('mobile drawer opens and navigates', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile-390', 'mobile only')
  await page.goto('/')
  await page.getByRole('button', { name: /open navigation/i }).click()
  await page.getByRole('dialog').getByRole('link', { name: 'Week' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL(/#plan$/)
})
