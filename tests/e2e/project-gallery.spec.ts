import { expect, test } from '@playwright/test';
import { fillProjectDetails, imageFiles, installSupabaseMock, signInAsAdmin, svgImageFile } from './support';

test('appends a second selection to the first and publishes all five images', async ({ page }) => {
  const backend = await installSupabaseMock(page);
  await signInAsAdmin(page);
  await fillProjectDetails(page, 'Sequential five-image project');

  const picker = page.locator('.project-form input[type="file"]');
  await picker.setInputFiles(imageFiles(1, 'first'));
  await expect(page.locator('.project-form .file-preview-item')).toHaveCount(1);
  await expect.poll(() => backend.uploadedProjectImages.length).toBe(1);

  await picker.setInputFiles(imageFiles(4, 'later'));
  await expect(page.locator('.project-form .file-preview-item')).toHaveCount(5);
  await expect.poll(() => backend.uploadedProjectImages.length).toBe(5);
  await page.getByRole('button', { name: /Save & publish project/i }).click();
  await expect(page.getByText('Project published successfully')).toBeVisible();

  const project = backend.projects[0];
  expect(project.project_images).toHaveLength(5);
  expect(project.project_images.map(image => image.sort_order)).toEqual([0, 1, 2, 3, 4]);
  expect(project.cover_image_path).toBe(project.project_images[0].storage_path);
  expect(backend.uploadedProjectImages.every(image => image.contentType === 'image/webp')).toBe(true);

  await page.goto('/our-work');
  const card = page.locator('.project-card').filter({ hasText: 'Sequential five-image project' }).first();
  await expect(card).toBeVisible();
  await card.click();
  await expect(page.locator('.detail-image-grid img')).toHaveCount(5);
});

test('accepts five simultaneous images and keeps them when editing to add another', async ({ page }) => {
  const backend = await installSupabaseMock(page);
  await signInAsAdmin(page);
  await fillProjectDetails(page, 'Five-at-once project');

  const picker = page.locator('.project-form input[type="file"]');
  await picker.setInputFiles(imageFiles(5, 'together'));
  await expect(page.locator('.project-form .file-preview-item')).toHaveCount(5);
  await expect.poll(() => backend.uploadedProjectImages.length).toBe(5);
  await page.getByRole('button', { name: /Save & publish project/i }).click();
  await expect(page.getByText('Project published successfully')).toBeVisible();
  await page.getByRole('button', { name: 'Edit Five-at-once project' }).click();

  await picker.setInputFiles(imageFiles(1, 'added-later'));
  await expect(page.locator('.project-form .file-preview-item')).toHaveCount(1);
  await expect.poll(() => backend.uploadedProjectImages.length).toBe(6);
  await page.getByRole('button', { name: /Save & publish project/i }).click();
  await expect(page.locator('.project-gallery-admin-item')).toHaveCount(6);
  expect(backend.projects[0].project_images).toHaveLength(6);
  const secondImagePath = backend.projects[0].project_images[1].storage_path;
  await page.getByRole('button', { name: 'Move image 2 earlier' }).click();
  await expect.poll(() => backend.projects[0].cover_image_path).toBe(secondImagePath);
  await page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Remove image 6' }).click();
  await expect(page.locator('.project-gallery-admin-item')).toHaveCount(5);
  expect(backend.projects[0].project_images).toHaveLength(5);
});

test('stores and displays at least twenty gallery images in selection order', async ({ page }) => {
  const backend = await installSupabaseMock(page);
  await signInAsAdmin(page);
  await fillProjectDetails(page, 'Twenty-image project');

  await page.locator('.project-form input[type="file"]').setInputFiles(imageFiles(20, 'twenty'));
  await expect(page.locator('.project-form .file-preview-item')).toHaveCount(20);
  await expect.poll(() => backend.uploadedProjectImages.length, { timeout: 30_000 }).toBe(20);
  await page.getByRole('button', { name: /Save & publish project/i }).click();
  await expect(page.getByText('Project published successfully')).toBeVisible();
  await expect(page.locator('.project-gallery-admin-item')).toHaveCount(20);
  expect(backend.projects[0].project_images.map(image => image.sort_order)).toEqual(Array.from({ length: 20 }, (_, index) => index));
  expect(backend.uploadedProjectImages.every(image => image.contentType === 'image/webp')).toBe(true);

  await page.goto('/our-work');
  await page.locator('.project-card').filter({ hasText: 'Twenty-image project' }).first().click();
  await expect(page.locator('.detail-image-grid img')).toHaveCount(20);
});

test('previews and uploads SVG project images as safe WebP files', async ({ page }) => {
  const backend = await installSupabaseMock(page);
  await signInAsAdmin(page);
  await fillProjectDetails(page, 'SVG project image');
  await page.locator('.project-form input[type="file"]').setInputFiles(svgImageFile());

  const preview = page.locator('.project-form .file-preview-item img');
  await expect.poll(() => preview.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect.poll(() => backend.uploadedProjectImages.length).toBe(1);
  expect(backend.uploadedProjectImages[0].contentType).toBe('image/webp');
});
