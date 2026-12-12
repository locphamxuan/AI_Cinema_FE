import { callApi, expect, signIn, test } from './fixtures';

const ALLEY = '/projects/11111111-1111-4111-8111-000000000005';
const episode = (n: number) => `44444444-0000-4000-8000-${String(n).padStart(12, '0')}`;

test('ST-WEB-08 the Content Manager writes each episode script, completes them and locks the project', async ({ page }) => {
  await signIn(page, 'manager');
  await page.goto(`/manager${ALLEY}?tab=episodes`);

  const blockers = page.getByRole('status').filter({ hasText: 'Chưa hoàn tất được:' });
  await expect(page.getByRole('heading', { name: 'Hoàn tất kịch bản' })).toBeVisible();
  await expect(blockers).toContainText('tập 1, 2 chưa có kịch bản');
  expect(await callApi(page, 'POST', `${ALLEY}/script/complete`)).toBe(409);

  await page.getByRole('button', { name: 'Sửa tập 1' }).click();
  await page.getByLabel('Kịch bản của tập').fill('CẢNH 1 - NỘI. CĂN HỘ - ĐÊM\nAn nhìn ra con hẻm vắng.');
  await page.getByRole('dialog').getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByText('Đã lưu tập')).toBeVisible();
  await expect(blockers).toContainText('tập 2 chưa có kịch bản');

  await page.getByRole('button', { name: 'Sửa tập 2' }).click();
  await page.getByLabel('Kịch bản của tập').fill('CẢNH 1 - NGOẠI. HẺM - NGÀY');
  await page.getByRole('dialog').getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByText('Đã lưu tập')).toBeVisible();
  await expect(blockers).toHaveCount(0);

  await page.getByRole('button', { name: 'Hoàn tất kịch bản' }).click();
  await expect(page.getByText('Đã hoàn tất kịch bản, hợp đồng mẫu đã gửi cho hãng phim')).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Cấu trúc phim và kịch bản đã khoá' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sửa tập 1' })).toHaveCount(0);
  expect(await callApi(page, 'PATCH', `/episodes/${episode(10)}`, { script: 'Không được sửa sau khi hoàn tất' })).toBe(409);

  await page.getByRole('tab', { name: 'Hợp đồng' }).click();
  const contract = page.getByRole('region', { name: 'Hợp đồng với Hãng phim Lumen Studio' });
  await expect(contract.getByRole('heading', { name: 'Vòng 1', exact: true })).toBeVisible();
  await expect(contract.getByText('Đã gửi Hãng phim, chờ Hãng phim ký')).toBeVisible();
});

test('ST-WEB-22 only the Content Manager in charge can complete the episode scripts', async ({ page }) => {
  await signIn(page, 'admin');
  expect(await callApi(page, 'POST', `${ALLEY}/script/complete`)).toBe(403);

  await signIn(page, 'manager2');
  expect(await callApi(page, 'GET', ALLEY)).toBe(404);
  expect(await callApi(page, 'POST', `${ALLEY}/script/complete`)).toBe(404);
});
