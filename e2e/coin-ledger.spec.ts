import { expect, signIn, test } from './fixtures';

test('ST-WEB-37 the Admin finds the Coin rows of one account and reads its wallet, without changing any balance', async ({ page }) => {
  await signIn(page, 'admin');
  await page.goto('/admin/coin-transactions');
  const ledger = page.getByRole('region', { name: 'Giao dịch Coin' });

  // Every row names the account it belongs to.
  await expect(ledger.getByRole('row').filter({ hasText: 'member@aicinema.vn' })).toContainText('Thành viên Một');
  await expect(ledger.getByRole('row').filter({ hasText: 'ha@test.vn' })).toContainText('Trần Thu Hà');

  await ledger.getByRole('searchbox', { name: 'Tìm theo tên hoặc email tài khoản' }).fill('ha@test');
  await expect(ledger.getByRole('row').filter({ hasText: 'member@aicinema.vn' })).toHaveCount(0);
  await expect(ledger.getByRole('row').filter({ hasText: 'ha@test.vn' })).toHaveCount(1);

  // The wallet is read from the account card (eye action), never adjusted there.
  await page.goto('/admin/permissions?tab=accounts');
  await page.getByRole('button', { name: 'Xem Thành viên Một' }).click();
  const card = page.getByRole('dialog');
  await expect(card).toContainText('Thành viên Một · member@aicinema.vn');
  await expect(card).toContainText('Coin chính120');
  await expect(card.getByRole('button', { name: /Điều chỉnh/ })).toHaveCount(0);
});
