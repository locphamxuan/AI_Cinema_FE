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
});

test('ST-WEB-41 the Admin pays a film commission to its studio, never more than owed', async ({ page }) => {
  await signIn(page, 'admin');
  await page.goto('/admin/finance?tab=commissions');

  const table = page.getByRole('table');
  const row = table.getByRole('row').filter({ hasText: 'Ánh sáng cuối' });
  await expect(row.getByText('30.000.000 VND').first()).toBeVisible();
  await row.getByRole('button', { name: 'Chi tiết' }).click();
  await expect(page.getByRole('dialog').getByText('Tập 1 · Khởi đầu')).toBeVisible();
  await page.keyboard.press('Escape');

  await row.getByRole('button', { name: 'Ghi nhận thanh toán' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Số tiền').fill('30000001');
  await expect(dialog.getByText(/Không vượt số còn phải trả/)).toBeVisible();
  await dialog.getByLabel('Số tiền').fill('10000000');
  await dialog.getByLabel('Mã giao dịch').fill('FT26346');
  await dialog.getByRole('button', { name: 'Ghi nhận thanh toán' }).click();
  await expect(page.getByText('Đã ghi nhận thanh toán hoa hồng')).toBeVisible();
  await expect(row.getByText('20.000.000 VND')).toBeVisible();
});
