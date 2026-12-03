import { callApi, expect, signIn, test, writes } from './fixtures';

const LIGHT = '/projects/11111111-1111-4111-8111-000000000001';
const MONSOON = '/projects/11111111-1111-4111-8111-000000000004';
const episode = (n: number) => `44444444-0000-4000-8000-${String(n).padStart(12, '0')}`;
const title = (page: import('@playwright/test').Page, name: string) => page.getByRole('heading', { name }).locator('..');

test('ST-WEB-17 the Content Manager prices inside the Admin range, and publishes or schedules only once the whole project is confirmed', async ({ page }) => {
  await signIn(page, 'manager');
  // Episode 1 passed the checks but its Final Film is not confirmed: it holds back every release of the project (409).
  await page.goto(`/manager${MONSOON}/episodes/${episode(8)}`);
  const release = page.getByRole('region', { name: 'Định giá & phát hành' });
  await expect(release.getByText(/Dự án chưa xong/)).toContainText('Tập 1');
  await expect(release.getByRole('button', { name: 'Phát hành ngay' })).toBeDisabled();
  await page.goto(`/manager${MONSOON}/episodes/${episode(7)}`);
  await expect(page.getByText('Cần xác nhận Phim bản cuối trước khi phát hành.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Phát hành ngay' })).toBeDisabled();
  expect(await callApi(page, 'POST', `/episodes/${episode(7)}/publications`)).toBe(409);
  expect(await callApi(page, 'POST', `/episodes/${episode(8)}/publications`)).toBe(409);
  await page.getByRole('region', { name: 'Phim bản cuối' }).getByRole('button', { name: 'Xác nhận Phim bản cuối' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Xác nhận Phim bản cuối' }).click();
  await expect(page.getByText('Đã xác nhận Phim bản cuối', { exact: true })).toBeVisible();

  await page.goto(`/manager${MONSOON}/episodes/${episode(8)}`);
  const price = release.getByLabel(/Giá Xu \(khoảng hợp lệ 1–100\)/);
  // A price outside the range the Admin set is refused on the screen and by the API (400 PRICE_OUT_OF_RANGE).
  await price.fill('500');
  await expect(release.getByText('Giá Xu phải trong khoảng Quản trị viên cho phép (1–100).')).toBeVisible();
  await expect(release.getByRole('button', { name: 'Lưu giá' })).toBeDisabled();
  expect(await callApi(page, 'PATCH', `/episodes/${episode(8)}/coin-price`, { coinPrice: 500 })).toBe(400);
  await price.fill('20');
  await release.getByRole('button', { name: 'Lưu giá' }).click();
  await expect(page.getByText('Đã lưu giá Xu')).toBeVisible();
  await release.getByRole('checkbox', { name: 'Miễn phí cho thành viên chưa mua gói' }).check();
  await release.getByRole('button', { name: 'Lưu giá' }).click();
  await expect(page.getByText('Tập miễn phí cho thành viên')).toBeVisible();

  await release.getByRole('button', { name: 'Phát hành ngay' }).click();
  await expect(page.getByRole('dialog').getByText('Miễn phí cho thành viên', { exact: true })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Phát hành' }).click();
  await expect(page.getByText('Tập đã phát hành')).toBeVisible();
  await expect(title(page, 'Tập 2: Mưa rào')).toContainText('Đã phát hành');
  // Only the refused API call carried 500; the screen sent the valid price, the free tick (which clears it) and the release.
  expect((await writes(page, new RegExp(`/episodes/${episode(8)}/`))).map((c) => c.body)).toEqual([{}, { coinPrice: 500 }, { coinPrice: 20 }, { isFreeForMember: true }, {}]);

  await page.goto(`/manager${MONSOON}/episodes/${episode(9)}`);
  await page.getByLabel('Lên lịch lúc').fill('2027-03-01T20:00');
  await page.getByRole('button', { name: 'Lên lịch', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Lên lịch' }).click();
  await expect(page.getByText('Đã lên lịch phát hành')).toBeVisible();
  await expect(title(page, 'Tập 3: Nắng lên')).toContainText('Đã lên lịch');
  expect((await writes(page, /\/publications$/)).at(-1)?.body).toEqual({ scheduledAt: '2027-03-01T13:00:00.000Z' });

  // The Admin follows the release as oversight, and has no way to publish an episode itself.
  await signIn(page, 'admin');
  await page.goto('/admin/notifications');
  await expect(page.locator('main').getByText('Tập 2 của phim "Gió mùa" đã phát hành.')).toBeVisible();
  await page.goto(`/admin${MONSOON}/episodes/${episode(7)}`);
  await expect(page.getByRole('heading', { name: 'Tập 1: Mây đen' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Phát hành ngay|Lưu giá|Lên lịch/ })).toHaveCount(0);
  expect(await callApi(page, 'POST', `/episodes/${episode(7)}/publications`)).toBe(403);
});

test('ST-WEB-18 a take-down for revision goes back to the studio, a removal refunds the Coins', async ({ page }) => {
  await signIn(page, 'manager');
  await page.goto(`/manager${LIGHT}`);
  await expect(page.getByText(/Đang sửa/)).toHaveCount(0);
  await page.goto(`/manager${LIGHT}/episodes/${episode(1)}`);
  await page.getByRole('button', { name: 'Gỡ tập' }).click();
  let dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('radio', { name: 'Gỡ để sửa' })).toBeChecked();
  await dialog.getByLabel('Nhận xét gửi Hãng phim').fill('Lỗi âm thanh ở phút 05:00.');
  await dialog.getByRole('button', { name: 'Gỡ tập' }).click();
  await expect(page.getByText('Đã gỡ tập để sửa')).toBeVisible();
  await expect(title(page, 'Tập 1: Khởi đầu')).toContainText('Yêu cầu sửa');

  await page.goto(`/manager${LIGHT}`);
  await expect(page.getByRole('status').filter({ hasText: 'Đang sửa' })).toHaveText('Đang sửa 1 tập: mùa 1: tập 1');
  await page.goto(`/manager${LIGHT}/episodes/${episode(1)}`);
  await expect(page.getByText(/Tập đã bị gỡ để sửa/)).toBeVisible();
  await expect(page.getByText('Taken down to be fixed: Lỗi âm thanh ở phút 05:00.')).toBeVisible();
  await expect(title(page, 'Tập 1: Khởi đầu')).toContainText('Yêu cầu sửa');

  await page.goto(`/manager${LIGHT}/episodes/${episode(2)}`);
  await page.getByRole('button', { name: 'Gỡ tập' }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: 'Gỡ hẳn' }).check();
  await expect(dialog).toContainText('người đã mua được hoàn Xu');
  await dialog.getByLabel(/Ghi chú/).fill('Vi phạm bản quyền nhạc nền.');
  await dialog.getByRole('button', { name: 'Gỡ tập' }).click();
  await expect(page.getByText('Đã gỡ hẳn tập')).toBeVisible();
  await expect(title(page, 'Tập 2: Bóng tối')).toContainText('Đã gỡ');

  // The member who bought episode 2 got the 10 Coins back, which the Admin reads in the Coin ledger.
  await signIn(page, 'admin');
  await page.goto('/admin/coin-transactions');
  await expect(page.getByRole('row').filter({ hasText: 'Hoàn Xu' })).toContainText('+10');
});

test('ST-WEB-19 the Content Manager sends a confirmed Final Film back; the studio is not contacted and the Admin cannot', async ({ page }) => {
  await signIn(page, 'manager');
  await page.goto(`/manager${MONSOON}/episodes/${episode(9)}`);
  const final = page.getByRole('region', { name: 'Phim bản cuối' });
  await final.getByRole('button', { name: 'Trả lại Phim bản cuối' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/Lý do/).fill('Ảnh bìa và đoạn kết chưa khớp kịch bản.');
  await dialog.getByRole('button', { name: 'Trả lại' }).click();
  await expect(page.getByText('Đã trả lại Phim bản cuối')).toBeVisible();
  await expect(final.getByRole('note').filter({ hasText: 'bị trả lại' })).toContainText('Phim bản cuối bị trả lại: Ảnh bìa và đoạn kết chưa khớp kịch bản.');
  await expect(final.getByRole('button', { name: 'Xác nhận Phim bản cuối' })).toBeVisible();
  // Nothing went to the studio: the episode is still checked, not sent back for changes, and no review was written.
  await expect(title(page, 'Tập 3: Nắng lên')).toContainText('Đạt kiểm tra');
  expect((await writes(page, /^\/(episodes|media-assets|publications)\//)).map((c) => c.path)).toEqual([`/episodes/${episode(9)}/final-rejection`]);

  // The Admin only oversees: the API refuses it the same step.
  await signIn(page, 'admin');
  expect(await callApi(page, 'POST', `/episodes/${episode(8)}/final-rejection`, { reason: 'Quản trị viên thử trả lại.' })).toBe(403);
});
