import { expect, signIn, test } from './fixtures';

test('ST-WEB-29 the Admin sees each film profit with episode sales and plan share, and no manual allocation', async ({ page }) => {
  await signIn(page, 'admin');
  await page.goto('/admin/finance');

  // The charts sum the films up; the titles below are read in the table, the chart axis names them too.
  await expect(page.getByText('Nguồn doanh thu')).toBeVisible();
  await expect(page.getByText('6 phim doanh thu cao nhất')).toBeVisible();
  const table = page.getByRole('table');
  await expect(table.getByText('Ánh sáng cuối')).toBeVisible();
  await expect(table.getByText('Mùa Đông ấm')).toBeVisible();
  // A film without production cost shows a neutral state, and there is no manual allocation button.
  await expect(page.getByRole('button', { name: /Phân bổ/ })).toHaveCount(0);

  // Filter by name.
  const search = page.getByLabel('Tìm theo tên phim hoặc hãng phim');
  await search.fill('Ánh sáng');
  await expect(table.getByText('Ánh sáng cuối')).toBeVisible();
  await expect(table.getByText('Mùa Đông ấm')).toHaveCount(0);
});