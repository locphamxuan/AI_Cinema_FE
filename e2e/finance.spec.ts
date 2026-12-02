import { expect, signIn, test } from './fixtures';

test('ST-WEB-23 the Admin opens the finance report', async ({ page }) => {
  await signIn(page, 'admin');
  await page.goto('/admin/finance');

  // The profit report loads, and the risk-flag tab is gone with the module.
  await expect(page.getByLabel('Tìm theo tên phim hoặc hãng phim')).toBeVisible();
  await expect(page.getByText('Giao dịch rủi ro')).toHaveCount(0);
  await expect(page.getByText('Không tải được')).toHaveCount(0);
});
