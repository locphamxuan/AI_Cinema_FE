import type { Page } from '@playwright/test';
import { callApi, expect, signIn, test, writes } from './fixtures';

const ALLEY = '/projects/11111111-1111-4111-8111-000000000005';

async function saveScript(page: Page, content: string) {
  await page.getByLabel(/Nội dung kịch bản/).fill(content);
  await page.getByRole('button', { name: 'Lưu bản kịch bản' }).click();
  await expect(page.getByText('Đã lưu bản kịch bản')).toBeVisible();
}

test('ST-WEB-08 the Content Manager writes the script, checks it and makes it final, which sends the studio its contract', async ({ page }) => {
  await signIn(page, 'manager');
  await page.goto(`/manager${ALLEY}?tab=script`);
  await saveScript(page, 'CẢNH 1 - NỘI. CĂN HỘ - ĐÊM\nAn nhìn ra con hẻm vắng.');
  await expect(page.getByText('Bản 1 đang chờ kiểm tra.')).toBeVisible();

  await page.getByRole('button', { name: 'Duyệt kịch bản' }).click();
  await expect(page.getByText('Đã kiểm tra, chờ chốt bản cuối').first()).toBeVisible();
  await page.getByRole('button', { name: 'Đồng ý Kịch bản bản cuối' }).click();
  await expect(page.getByText('Đã duyệt Kịch bản bản cuối, hợp đồng mẫu đã gửi Studio')).toBeVisible();
  await expect(page.getByText('Kịch bản bản cuối (bản 1) đã khoá; hệ thống đã gửi hợp đồng mẫu cho Studio.')).toBeVisible();

  // The studio now has its template contract: round 1, sent and waiting for its signature.
  await page.getByRole('tab', { name: 'Hợp đồng' }).click();
  const contract = page.getByRole('region', { name: 'Hợp đồng với Studio Lumen Studio' });
  await expect(contract.getByText(/Vòng 1 · Studio Lumen Studio/)).toBeVisible();
  await expect(contract.getByText('Đã gửi Studio, chờ Studio ký')).toBeVisible();
  // One Content Manager did every step.
  expect((await writes(page, /\/script\//)).map((c) => [c.path.split('/').pop(), c.user])).toEqual([
    ['versions', 'manager@aicinema.vn'],
    ['review', 'manager@aicinema.vn'],
    ['final-review', 'manager@aicinema.vn'],
  ]);
});

test('ST-WEB-09 the Content Manager sends the script back with a required comment and version 2 waits for its check', async ({ page }) => {
  await signIn(page, 'manager');
  await page.goto(`/manager${ALLEY}?tab=script`);
  await saveScript(page, 'CẢNH 1 - NGOẠI. HẺM - NGÀY');

  await page.getByRole('button', { name: 'Yêu cầu sửa' }).click();
  const dialog = page.getByRole('dialog');
  // The comment is required: the send button stays off until there is one.
  await expect(dialog.getByRole('button', { name: 'Gửi yêu cầu sửa' })).toBeDisabled();
  await dialog.getByLabel('Ghi chú cần sửa').fill('Thêm cảnh mở đầu giới thiệu nhân vật chính.');
  await dialog.getByRole('button', { name: 'Gửi yêu cầu sửa' }).click();
  await expect(page.getByText('Cần sửa').first()).toBeVisible();

  await expect(page.getByText('Thêm cảnh mở đầu giới thiệu nhân vật chính.')).toBeVisible();
  await page.getByLabel(/Nội dung kịch bản/).fill('CẢNH 0 - NỘI. NHÀ AN - SÁNG\nCẢNH 1 - NGOẠI. HẺM - NGÀY');
  await page.getByLabel(/Ghi chú thay đổi/).fill('Thêm cảnh mở đầu.');
  await page.getByRole('button', { name: 'Lưu bản kịch bản' }).click();
  await expect(page.getByText('Bản 2 đang chờ kiểm tra.')).toBeVisible();
});

test('ST-WEB-22 the Admin reads the script without acting on it, and another Content Manager cannot reach it', async ({ page }) => {
  await signIn(page, 'admin');
  await page.goto(`/admin${ALLEY}?tab=script`);
  await expect(page.getByText('Chưa có bản kịch bản nào.')).toBeVisible();
  await expect(page.getByLabel(/Nội dung kịch bản/)).toHaveCount(0);
  expect(await callApi(page, 'POST', `${ALLEY}/script/versions`, { content: 'CẢNH 1' })).toBe(403);

  // The project belongs to Manager Một: Manager Hai is told it does not exist.
  await signIn(page, 'manager2');
  expect(await callApi(page, 'GET', `${ALLEY}/script`)).toBe(404);
  expect(await callApi(page, 'POST', `${ALLEY}/script/versions`, { content: 'CẢNH 1' })).toBe(404);
});
