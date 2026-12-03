import { callApi, expect, signIn, test, writes } from './fixtures';

const ALLEY = '/projects/11111111-1111-4111-8111-000000000005';

test('ST-WEB-10 the Content Manager sets the budget once and corrects it with a reason; the Admin only reads it', async ({ page }) => {
  await signIn(page, 'manager');
  await page.goto(`/manager${ALLEY}?tab=fee`);
  const form = page.getByRole('region', { name: 'Đặt ngân sách sản xuất' });
  await form.getByLabel('Số tiền').fill('200.000.000');
  await form.getByRole('button', { name: 'Đặt ngân sách' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Đặt ngân sách' }).click();
  await expect(page.getByText('Đã đặt ngân sách')).toBeVisible();
  // Set once: the form now only corrects it with a reason, and a second budget is refused by the API.
  const correct = page.getByRole('region', { name: 'Điều chỉnh ngân sách' });
  await expect(correct).toBeVisible();
  await expect(page.getByRole('region', { name: 'Đặt ngân sách sản xuất' })).toHaveCount(0);
  expect(await callApi(page, 'POST', `${ALLEY}/costs/entries`, { entryType: 'BUDGET', amountVnd: 300_000_000 })).toBe(409);

  await correct.getByLabel('Số tiền').fill('260.000.000');
  await correct.getByLabel('Lý do (bắt buộc)').fill('Hãng phim cần thêm chi phí dựng cảnh đêm.');
  await correct.getByRole('button', { name: 'Ghi điều chỉnh' }).click();
  await expect(page.getByRole('dialog')).toContainText('260.000.000');
  await page.getByRole('dialog').getByRole('button', { name: 'Ghi điều chỉnh' }).click();
  await expect(page.getByText('Đã điều chỉnh ngân sách')).toBeVisible();
  await expect(page.getByText('Hãng phim cần thêm chi phí dựng cảnh đêm.')).toBeVisible();

  // The Admin oversees: it reads the ledger but has no form, and the API refuses a budget entry from it.
  await signIn(page, 'admin');
  await page.goto(`/admin${ALLEY}?tab=fee`);
  await expect(page.getByText('Hãng phim cần thêm chi phí dựng cảnh đêm.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Điều chỉnh ngân sách' })).toHaveCount(0);
  expect(await callApi(page, 'POST', `${ALLEY}/costs/entries`, { entryType: 'CORRECTION', amountVnd: 1_000_000, reason: 'Quản trị viên thử.' })).toBe(403);
  // The Admin's call stopped at the permission check: only the Content Manager's calls reached the ledger.
  expect((await writes(page, /\/costs\/entries$/)).map((c) => c.user)).toEqual(Array(3).fill('manager@aicinema.vn'));
});
