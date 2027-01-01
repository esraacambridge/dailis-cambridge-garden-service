import { expect, test } from '@playwright/test';
import { fillProjectDetails, imageFiles, installSupabaseMock, signInAsAdmin } from './support';

test('keeps before and after uploads separate from regular project galleries', async ({ page }) => {
  const backend = await installSupabaseMock(page);
  await signInAsAdmin(page);
  await fillProjectDetails(page, 'Before and after project');
  await page.getByLabel('Project display type').selectOption({ value: 'Before & After' });
  const pickers = page.locator('.project-form input[type="file"]');
  await pickers.nth(0).setInputFiles(imageFiles(1, 'before'));
  await pickers.nth(1).setInputFiles(imageFiles(1, 'after'));
  await expect.poll(() => backend.uploadedProjectImages.length).toBe(2);
  await page.getByRole('button', { name: /Save & publish project/i }).click();
  await expect(page.getByText('Project published successfully')).toBeVisible();

  const project = backend.projects[0];
  expect(project.project_images.map(image => image.image_type)).toEqual(['before', 'after']);
  expect(project.project_images.map(image => image.sort_order)).toEqual([0, 0]);
  expect(project.project_images.map(image => image.pair_key)).toEqual(['0', '0']);
  expect(project.cover_image_path).toBe(project.project_images[0].storage_path);

  await page.goto('/our-work');
  await page.locator('.project-card').filter({ hasText: 'Before and after project' }).first().click();
  await expect(page.locator('.comparison-slider')).toHaveCount(1);
  await expect(page.locator('.comparison-label-before')).toHaveText('Before');
  await expect(page.locator('.comparison-label-after')).toHaveText('After');
});
