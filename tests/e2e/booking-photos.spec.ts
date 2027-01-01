import { expect, test } from '@playwright/test';
import { imageFiles, installSupabaseMock, signInAsAdmin, svgImageFile, tiffImageFile } from './support';

test('shows and focuses the saved booking confirmation from the bottom of the mobile form', async ({ page }) => {
  const backend = await installSupabaseMock(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/book');
  await page.getByLabel('Full name').fill('Visible Confirmation');
  await page.getByLabel('Email address').fill('customer@example.com');
  await page.getByLabel('Phone number').fill('01234567890');
  await page.locator('.booking-form .form-section select').last().selectOption('Google Search');

  const submitButton = page.getByRole('button', { name: /Send booking request/i });
  await submitButton.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await submitButton.click();

  const confirmation = page.locator('.confirmation-card').locator('..');
  const heading = page.locator('.confirmation-card h1');
  await expect(heading).toBeFocused();
  await expect(page.locator('.confirmation-icon')).toBeVisible();
  await expect(page.getByText('Request received')).toBeVisible();
  await expect(page.getByText(/not confirmed yet/)).toBeVisible();
  await expect(page.getByText('CG-E2E1')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Back to home' })).toBeVisible();
  await expect(confirmation.getByRole('link', { name: 'Call Dailis' })).toBeVisible();
  const bounds = await confirmation.evaluate(element => {
    const rect = element.getBoundingClientRect();
    return { top: rect.top, bottom: rect.bottom, height: window.innerHeight };
  });
  expect(bounds.top).toBeGreaterThanOrEqual(0);
  expect(bounds.bottom).toBeLessThanOrEqual(bounds.height);
  expect(backend.bookings).toHaveLength(1);
});

test('appends more than ten mobile photo selections and shows every saved photo to the admin', async ({ page }) => {
  const backend = await installSupabaseMock(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/book');
  await page.getByLabel('Full name').fill('Garden Customer');
  await page.getByLabel('Email address').fill('customer@example.com');
  await page.getByLabel('Phone number').fill('01234567890');

  const picker = page.locator('.booking-photo-upload input[type="file"]');
  await picker.setInputFiles(imageFiles(1, 'booking-first'));
  await expect(page.locator('.booking-photo-preview')).toHaveCount(1);
  await expect.poll(() => backend.uploadedBookingImages.length).toBe(1);
  await picker.setInputFiles(imageFiles(10, 'booking-later'));
  await expect(page.locator('.booking-photo-preview')).toHaveCount(11);
  await expect.poll(() => backend.uploadedBookingImages.length).toBe(11);
  await expect(page.getByText('Upload Photos')).toBeVisible();
  await expect(page.getByText('Add photos of your garden (optional)')).toBeVisible();
  await expect(page.locator('.booking-photo-upload')).not.toContainText(/JPG|HEIC|format/i);
  await page.locator('.booking-form .form-section select').last().selectOption('Google Search');

  await page.getByRole('button', { name: /Send booking request/i }).click();
  await expect(page.getByText('Request received')).toBeVisible();
  expect(backend.bookingArguments[0].p_photo_paths).toHaveLength(11);
  expect(new Set(backend.bookingArguments[0].p_photo_paths as string[]).size).toBe(11);

  await signInAsAdmin(page);
  await page.getByRole('button', { name: 'Bookings', exact: false }).click();
  await page.locator('.booking-table-row').click();
  await expect(page.locator('.booking-photo-grid img')).toHaveCount(11);
});

test('rejects a corrupt photo without discarding booking details', async ({ page }) => {
  const backend = await installSupabaseMock(page);
  await page.goto('/book');
  await page.getByLabel('Full name').fill('Kept Customer Details');
  await page.locator('.booking-photo-upload input[type="file"]').setInputFiles({
    name: 'corrupt.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from('not an image'),
  });

  await expect(page.getByText('One or more photos could not be uploaded. Remove them or try again.')).toBeVisible();
  await expect(page.getByLabel('Full name')).toHaveValue('Kept Customer Details');
  expect(backend.uploadedBookingImages).toHaveLength(0);
  await page.getByRole('button', { name: 'Remove photo' }).click();
  await expect(page.locator('.booking-photo-preview')).toHaveCount(0);
  await expect(page.getByLabel('Full name')).toHaveValue('Kept Customer Details');
});

test('converts sanitized SVG and TIFF uploads to storage-safe WebP images', async ({ page }) => {
  const backend = await installSupabaseMock(page);
  await page.goto('/book');
  const picker = page.locator('.booking-photo-upload input[type="file"]');
  await picker.setInputFiles(svgImageFile());
  await expect.poll(() => backend.uploadedBookingImages.length).toBe(1);
  await picker.setInputFiles(tiffImageFile());

  await expect(page.locator('.booking-photo-preview')).toHaveCount(2);
  await expect.poll(() => backend.uploadedBookingImages.length).toBe(2);
  expect(backend.uploadedBookingImages.every(image => image.contentType === 'image/webp')).toBe(true);
  expect(backend.uploadedBookingImages.every(image => image.path.endsWith('.webp'))).toBe(true);
});
