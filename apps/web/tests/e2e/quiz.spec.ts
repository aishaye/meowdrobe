import { test, expect } from '@playwright/test'

const unique = () => `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@vivie.test`

async function runQuiz(page: import('@playwright/test').Page, email: string) {
  await page.goto('/')
  await page.getByRole('link', { name: /request access/i }).click()
  await page.getByRole('button', { name: /Strict Minimalist/ }).click()
  await page.getByRole('button', { name: /wear this piece next month/ }).click()
  await page.getByRole('button', { name: /Build an archive/ }).click()
  await page.getByRole('textbox', { name: 'Email' }).fill(email)
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: /secure my spot/i }).click()
}

test('quiz → email → verdict', async ({ page }) => {
  const email = unique()
  await runQuiz(page, email)
  await expect(page.getByText('Precision Editor')).toBeVisible({ timeout: 10_000 })
  await expect(page.getByText(/You're in Batch 01\. Position #\d+\./)).toBeVisible()
})

test('same email twice → already in', async ({ page }) => {
  const email = unique()
  await runQuiz(page, email)
  await expect(page.getByText('Precision Editor')).toBeVisible({ timeout: 10_000 })
  await runQuiz(page, email)
  await expect(page.getByText(/You were already in\. Position #\d+\./)).toBeVisible({ timeout: 10_000 })
})

test('submit stays disabled without consent', async ({ page }) => {
  await page.goto('/#stylequiz')
  await page.getByRole('button', { name: /Avant-Garde/ }).click()
  await page.getByRole('button', { name: /nothing to wear/ }).click()
  await page.getByRole('button', { name: /Automate/ }).click()
  await page.getByRole('textbox', { name: 'Email' }).fill('x@y.co')
  await expect(page.getByRole('button', { name: /secure my spot/i })).toBeDisabled()
})
