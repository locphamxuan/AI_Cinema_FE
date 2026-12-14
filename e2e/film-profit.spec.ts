import { expect, signIn, test } from './fixtures';

test('ST-WEB-29 the Admin sees the Monthly plan as platform revenue and each film after its cost and commission', async ({ page }) => {
  await signIn(page, 'admin');
  await page.goto('/admin/finance');

  await expect(page.getByText('Lợi nhuận nền tảng')).toBeVisible();
  await expect(page.getByText('Nguồn doanh thu')).toBeVisible();
  await expect(page.getByText('Doanh thu gói Tháng theo tháng')).toBeVisible();
  // The titles below are read in the table, the chart axis names them too.
  const table = page.getByRole('table');
  await expect(table.getByText('Ánh sáng cuối')).toBeVisible();
  await expect(table.getByText('Mùa Đông ấm')).toBeVisible();
  await expect(table.getByText('ngân sách dự kiến')).toBeVisible();
  await expect(page.getByRole('button', { name: /Phân bổ/ })).toHaveCount(0);

  const search = page.getByLabel('Tìm theo tên phim hoặc hãng phim');
  await search.fill('Ánh sáng');
  await expect(table.getByText('Ánh sáng cuối')).toBeVisible();
  await expect(table.getByText('Mùa Đông ấm')).toHaveCount(0);

  // 13/12/2026: the Monthly-plan chart is narrowed to a year and months in a dialog; its menus work inside the dialog.
  await page.getByRole('button', { name: 'Lọc theo tháng và năm: 12 tháng gần nhất' }).click();
  const dialog = page.getByRole('dialog', { name: 'Lọc doanh thu gói Tháng' });
  await dialog.locator('button[role=combobox]').nth(0).click();
  await page.getByRole('listbox').getByRole('option', { name: /^Năm 20/ }).first().click();
  await dialog.locator('button[role=combobox]').nth(1).click();
  await page.getByRole('listbox').getByRole('option', { name: 'Tháng 10' }).click();
  await dialog.getByRole('button', { name: 'Áp dụng' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Lọc theo tháng và năm: T10 – T12\/20/ })).toBeVisible();
});

test('ST-WEB-41 the Admin reads the commission each studio earns per film, episode by episode, and records no payment', async ({ page }) => {
  await signIn(page, 'admin');
  await page.goto('/admin/finance?tab=commissions');

  const table = page.getByRole('table');
  const row = table.getByRole('row').filter({ hasText: 'Ánh sáng cuối' });
  await expect(row.getByText('Lumen Studio')).toBeVisible();
  await expect(row.getByText('20%')).toBeVisible();
  await expect(row.getByText('30.000.000 VND')).toBeVisible();
  // Whether the studio was paid is tracked outside the system (12/12/2026).
  await expect(page.getByRole('button', { name: /Ghi nhận thanh toán/ })).toHaveCount(0);
  await expect(page.getByText(/Đã trả|Còn nợ/)).toHaveCount(0);

  await row.getByRole('button', { name: 'Chi tiết' }).click();
  const dialog = page.getByRole('dialog');
  const episode = dialog.getByRole('row').filter({ hasText: 'Tập 1 · Khởi đầu' });
  await expect(episode).toBeVisible();
  await expect(episode.getByText('1.520')).toBeVisible();
  await expect(episode.getByText('30.000.000 VND')).toBeVisible();
  await expect(dialog.getByRole('button', { name: /thanh toán/i })).toHaveCount(0);
});
