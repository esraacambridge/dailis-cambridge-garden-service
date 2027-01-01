import { expect, test } from '@playwright/test';
import { installSupabaseMock } from './support';

test('shows the WhatsApp contact beside email in the footer', async ({ page }) => {
  await installSupabaseMock(page);
  await page.goto('/');

  const socialLinks = page.locator('.footer-social a');
  const whatsapp = page.getByRole('link', { name: 'Contact us on WhatsApp' });
  await expect(socialLinks).toHaveCount(4);
  await expect(socialLinks.nth(0)).toHaveAttribute('href', 'mailto:dailiscacs@gmail.com');
  await expect(socialLinks.nth(1)).toHaveAttribute('href', 'https://wa.me/447823802650');
  await expect(socialLinks.nth(1)).toHaveAttribute('target', '_blank');
  await expect(socialLinks.nth(1)).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(whatsapp.locator('svg')).toHaveAttribute('viewBox', '0 0 24 24');
  await expect(socialLinks.nth(2)).toHaveAttribute('href', 'tel:07823802650');
  await expect(socialLinks.nth(3)).toHaveAttribute('href', 'https://www.facebook.com/share/1JAzczyFnw/');
  await expect(whatsapp).toBeVisible();
});
