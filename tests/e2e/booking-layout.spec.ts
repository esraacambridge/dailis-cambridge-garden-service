import { expect, test } from '@playwright/test';
import { installSupabaseMock } from './support';

test('uses compact aligned fields on desktop and avoids horizontal overflow on mobile', async ({ page }) => {
  await installSupabaseMock(page);
  await page.goto('/book');

  await page.setViewportSize({ width: 1280, height: 900 });
  const firstRow = page.locator('.booking-form .form-row').first();
  const desktopColumns = await firstRow.evaluate(element => getComputedStyle(element).gridTemplateColumns.split(' ').length);
  expect(desktopColumns).toBe(2);
  const textareaHeight = await page.locator('.booking-form textarea').evaluate(element => element.getBoundingClientRect().height);
  expect(textareaHeight).toBeLessThan(130);
  const submitAlignment = await page.locator('.booking-submit').evaluate(element => {
    const text = element.querySelector('p')!.getBoundingClientRect();
    const button = element.querySelector('button')!.getBoundingClientRect();
    return Math.abs(text.bottom - button.bottom);
  });
  expect(submitAlignment).toBeLessThan(2);

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileColumns = await firstRow.evaluate(element => getComputedStyle(element).gridTemplateColumns.split(' ').length);
  expect(mobileColumns).toBe(1);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const inputHeight = await page.getByLabel('Full name').evaluate(element => element.getBoundingClientRect().height);
  expect(inputHeight).toBeGreaterThanOrEqual(44);
});
