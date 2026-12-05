import { callApi, expect, signIn, test, writes } from './fixtures';

const WINTER = '/projects/11111111-1111-4111-8111-000000000002';
const MONSOON = '/projects/11111111-1111-4111-8111-000000000004';

test('ST-WEB-05 the Content Manager adds a season with deadlines and an idea file, and a file of a wrong type is refused', async ({ page }) => {
  await signIn(page, 'manager');
  await page.goto(`/manager${WINTER}?tab=episodes`);
  await page.getByRole('button', { name: 'Thêm mùa' }).click();

  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Mùa 2 phát hành vào ngày').fill('2027-03-01');
  await dialog.getByLabel('Tên tập 1').fill('Mùa xuân');
  await dialog.getByLabel('Hạn giao tập 1').fill('2027-02-01');
  await dialog.getByRole('button', { name: 'Thêm mùa' }).click();
  await expect(page.getByText('Đã thêm mùa')).toBeVisible();
  const season = page.getByRole('region', { name: 'Mùa 2' });
  await expect(season.getByRole('link', { name: 'Mùa xuân' })).toBeVisible();
  const [added] = await writes(page, /\/seasons$/);
  expect(added.body).toMatchObject({ releaseStartDate: '2027-03-01', episodes: [{ title: 'Mùa xuân', deliveryDeadline: '2027-02-01' }] });

  // An idea file goes up from the "Đính kèm tệp" button under the idea; an executable is refused by the API, never listed.
  await page.getByRole('tab', { name: 'Tổng quan & Ý tưởng' }).click();
  await page.getByRole('button', { name: 'Sửa', exact: true }).click();
  const dialog2 = page.getByRole('dialog');
  const attach = async (file: { name: string; mimeType: string; buffer: Buffer }) => {
    const chooser = page.waitForEvent('filechooser');
    await dialog2.getByRole('button', { name: 'Đính kèm tệp ý tưởng' }).click();
    await (await chooser).setFiles(file);
  };
  await attach({ name: 'y-tuong.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 idea') });
  await expect(dialog2.getByText('y-tuong.pdf')).toBeVisible();
  await attach({ name: 'cong-cu.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('MZ') });
  await expect(page.getByText('Không thực hiện được')).toBeVisible();
  await expect(page.getByText(/Tệp phải là .* và nội dung phải khớp đuôi tệp/)).toBeVisible();
  await expect(dialog2.getByText('cong-cu.exe')).toHaveCount(0);
});

test('ST-WEB-06 the Admin hands a project to another Content Manager, who then works on it alone', async ({ page }) => {
  await signIn(page, 'admin');
  await page.goto(`/admin${WINTER}`);
  await page.getByRole('button', { name: 'Đổi Quản lý nội dung' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Đang phụ trách: Manager Một');
  await dialog.getByLabel('Quản lý nội dung mới').selectOption({ label: 'Manager Hai (manager2@aicinema.vn)' });
  // The reason is required: the button stays off until it is long enough.
  await expect(dialog.getByRole('button', { name: 'Đổi', exact: true })).toBeDisabled();
  await dialog.getByLabel('Lý do').fill('Manager Một nghỉ phép dài ngày.');
  await dialog.getByRole('button', { name: 'Đổi', exact: true }).click();
  await expect(page.getByText('Đã đổi Quản lý nội dung phụ trách')).toBeVisible();
  const [reassigned] = await writes(page, /\/manager$/);
  expect(reassigned).toMatchObject({ user: 'admin@aicinema.vn', body: { managerId: '00000000-0000-4000-8000-000000000003', reason: 'Manager Một nghỉ phép dài ngày.' } });

  // The new Content Manager was told, finds the project and may edit it.
  await signIn(page, 'manager2');
  await page.goto('/manager/notifications');
  await expect(page.locator('main').getByText('Bạn được giao phụ trách dự án phim "Mùa đông ấm"')).toBeVisible();
  await page.goto(`/manager${WINTER}`);
  await expect(page.getByRole('heading', { name: 'Mùa đông ấm' }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sửa', exact: true })).toBeVisible();
  expect(await callApi(page, 'GET', WINTER)).toBe(200);

  // The previous Content Manager no longer reaches it: the API answers as if it did not exist.
  await signIn(page, 'manager');
  expect(await callApi(page, 'GET', WINTER)).toBe(404);
  expect(await callApi(page, 'POST', `${WINTER}/seasons`, { episodes: [] })).toBe(404);
});

test('ST-WEB-07 a Content Manager stops an own project, the Admin stops another; nobody else may; there is no cancel', async ({ page }) => {
  await signIn(page, 'manager');
  await page.goto(`/manager${WINTER}`);
  await expect(page.getByRole('button', { name: 'Huỷ dự án' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Dừng dự án' }).click();
  let dialog = page.getByRole('dialog');
  await dialog.getByLabel('Lý do dừng').fill('Đối tác rút vốn đầu tư.');
  await dialog.getByRole('button', { name: 'Dừng dự án' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Dự án đã dừng' })).toContainText('Đối tác rút vốn đầu tư.');
  await expect(page.getByRole('button', { name: 'Dừng dự án' })).toHaveCount(0);

  // Another Content Manager cannot stop a project it does not own: the API hides it (404).
  await signIn(page, 'manager2');
  expect(await callApi(page, 'POST', `${MONSOON}/stop`, { reason: 'Manager Hai thử dừng dự án.' })).toBe(404);

  // The Admin stops any open project, as oversight.
  await signIn(page, 'admin');
  await page.goto(`/admin${MONSOON}`);
  await page.getByRole('button', { name: 'Dừng dự án' }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByLabel('Lý do dừng').fill('Kịch bản vi phạm bản quyền.');
  await dialog.getByRole('button', { name: 'Dừng dự án' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Dự án đã dừng' })).toContainText('Kịch bản vi phạm bản quyền.');
  expect((await writes(page, /\/stop$/)).map((c) => c.user)).toEqual(['manager@aicinema.vn', 'manager2@aicinema.vn', 'admin@aicinema.vn']);
  expect(await writes(page, /\/cancel$/)).toHaveLength(0);
});
