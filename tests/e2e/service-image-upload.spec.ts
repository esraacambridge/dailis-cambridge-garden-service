import { expect, test } from '@playwright/test';
import { imageFiles, installSupabaseMock, signInAsAdmin } from './support';

test('replaces a service image without losing the current image or crashing admin', async ({ page }) => {
  const backend = await installSupabaseMock(page);
  const previousImageUrl = 'http://127.0.0.1:54321/storage/v1/object/public/site-assets/services/service-1/current.webp';
  backend.serviceImageUrl = previousImageUrl;
  backend.serviceImageUploadFailures = 1;
  await signInAsAdmin(page);
  await page.getByRole('button', { name: 'Services', exact: true }).click();
  await page.locator('.service-admin-expand').filter({ hasText: 'Grass Cutting' }).click();

  const currentImage = page.locator('.service-image-current img');
  await expect(currentImage).toHaveAttribute('src', previousImageUrl);
  await page.locator('.service-image-main input[type="file"]').setInputFiles(imageFiles(1, 'replacement')[0]);
  const preview = page.locator('.service-image-main .file-preview-item img');
  await expect(preview).toBeVisible();
  await expect.poll(() => preview.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect(currentImage).toHaveAttribute('src', previousImageUrl);
  await expect(page.getByRole('heading', { name: 'Services', exact: true })).toBeVisible();

  await page.getByRole('button', { name: /Save main image/i }).click();
  await expect(page.getByText('The main image could not be updated. Please try again.')).toBeVisible();
  expect(backend.serviceImageUrl).toBe(previousImageUrl);
  expect(backend.uploadedServiceImages).toHaveLength(0);
  await expect(preview).toBeVisible();

  await page.getByRole('button', { name: /Save main image/i }).click();
  await expect(page.getByText('Main image updated for Grass Cutting.')).toBeVisible();
  expect(backend.uploadedServiceImages).toHaveLength(1);
  expect(backend.uploadedServiceImages[0].contentType).toBe('image/webp');
  expect(backend.serviceImageUrl).toContain('/storage/v1/object/public/site-assets/services/service-1/main-');
  expect(backend.removedServiceImages).toContain('services/service-1/current.webp');

  await page.goto('/grass-cutting-cambridge');
  await expect(page.getByRole('heading', { name: /Grass Cutting/ })).toBeVisible();
  await expect.poll(() => page.locator('.page-intro-image').evaluate(element => getComputedStyle(element).backgroundImage)).toContain(backend.serviceImageUrl!);
  await page.reload();
  await expect.poll(() => page.locator('.page-intro-image').evaluate(element => getComputedStyle(element).backgroundImage)).toContain(backend.serviceImageUrl!);

  await page.goto('/');
  await expect(page.locator('.service-card img').first()).toHaveAttribute('src', backend.serviceImageUrl!);
});
