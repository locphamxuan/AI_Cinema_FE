import { callApi, expect, signIn, test, writes } from './fixtures';

const WINTER = '/projects/11111111-1111-4111-8111-000000000002';
const MONSOON = '/projects/11111111-1111-4111-8111-000000000004';

test('ST-WEB-05 the Content Manager adds a season with deadlines and an idea file, and a file of a wrong type is refused', async ({ page }) => {
  await signIn(page, 'manager');
  await page.goto(`/manager${WINTER}?tab=episodes`);
  await page.getByRole('button', { name: 'Thêm mùa' }).click();

  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Mùa 2 phát hành từ').fill('2027-01-01');
  await dialog.getByLabel('Mùa 2 phát hành đến').fill('2027-06-30');
  await dialog.getByLabel('Tên tập 3').fill('Mùa xuân');
  await dialog.getByLabel('Hạn giao tập 3').fill('2027-02-01');
  await dialog.getByRole('button', { name: 'Thêm mùa' }).click();
  await expect(page.getByText('Đã thêm mùa')).toBeVisible();
  const season = page.getByRole('region', { name: 'Phần 2 (trọn bộ)' });
  await expect(season.getByRole('link', { name: 'Mùa xuân' })).toBeVisible();
  const [added] = await writes(page, /\/seasons$/);
  expect(added.body).toMatchObject({ releaseStartDate: '2027-01-01', episodes: [{ title: 'Mùa xuân', deliveryDeadline: '2027-02-01' }] });

  // An idea file goes up; an executable is refused by the API and never listed.
  await page.getByRole('tab', { name: 'Tổng quan & Ý tưởng' }).click();
  const ideas = page.getByRole('region', { name: 'Tệp ý tưởng gửi Studio' });
  const input = ideas.locator('input[type="file"]');
  await input.setInputFiles({ name: 'y-tuong.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 idea') });
  await expect(ideas.getByText('y-tuong.pdf')).toBeVisible();
  await input.setInputFiles({ name: 'cong-cu.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('MZ') });
  await expect(page.getByText('Không thực hiện được')).toBeVisible();
  await expect(page.getByText(/Tệp phải là .* và nội dung phải khớp đuôi tệp/)).toBeVisible();
  await expect(ideas.getByText('cong-cu.exe')).toHaveCount(0);
});

test('ST-WEB-06 the Admin hands a project to another Content Manager, who then works on it alone', async ({ page }) => {
  await signIn(page, 'admin');
  await page.goto(`/admin${WINTER}`);
  await page.getByRole('button', { name: 'Đổi Content Manager' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Đang phụ trách: Manager Một');
  await dialog.getByLabel('Content Manager mới').selectOption({ label: 'Manager Hai (manager2@aicinema.vn)' });
  // The reason is required: the button stays off until it is long enough.
  await expect(dialog.getByRole('button', { name: 'Đổi', exact: true })).toBeDisabled();
  await dialog.getByLabel('Lý do').fill('Manager Một nghỉ phép dài ngày.');
  await dialog.getByRole('button', { name: 'Đổi', exact: true }).click();
  await expect(page.getByText('Đã đổi Content Manager phụ trách')).toBeVisible();
  const [reassigned] = await writes(page, /\/manager$/);
  expect(reassigned).toMatchObject({ user: 'admin@aicinema.vn', body: { managerId: '00000000-0000-4000-8000-000000000003', reason: 'Manager Một nghỉ phép dài ngày.' } });

  // The new Content Manager was told, finds the project and writes on it.
  await signIn(page, 'manager2');
  await page.goto('/manager/notifications');
  await expect(page.locator('main').getByText('Bạn được giao phụ trách dự án phim "Mùa đông ấm"')).toBeVisible();
  await page.goto(`/manager${WINTER}`);
  await page.getByLabel('Nội dung trao đổi').fill('Giữ tông ấm áp, cao trào ở tập cuối.');
  await page.getByRole('button', { name: 'Gửi trao đổi' }).click();
  const notes = page.getByRole('region', { name: 'Trao đổi ý tưởng' });
  await expect(notes.getByText('Giữ tông ấm áp, cao trào ở tập cuối.')).toBeVisible();
  await expect(notes.getByText('Manager Hai')).toBeVisible();

  // The previous Content Manager no longer reaches it: the API answers as if it did not exist.
  await signIn(page, 'manager');
  expect(await callApi(page, 'GET', WINTER)).toBe(404);
  expect(await callApi(page, 'POST', `${WINTER}/seasons`, { episodes: [] })).toBe(404);
});

test('ST-WEB-07 a Content Manager cancels an own project, the Admin cancels another; nobody else may', async ({ page }) => {
  await signIn(page, 'manager');
  await page.goto(`/manager${WINTER}`);
  await page.getByRole('button', { name: 'Huỷ dự án' }).click();
  let dialog = page.getByRole('dialog');
  await dialog.getByLabel('Lý do huỷ').fill('Đối tác rút vốn đầu tư.');
  await dialog.getByRole('button', { name: 'Huỷ dự án' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Dự án đã bị huỷ' })).toContainText('Đối tác rút vốn đầu tư.');
  await expect(page.getByRole('button', { name: 'Huỷ dự án' })).toHaveCount(0);

  // Another Content Manager cannot cancel a project it does not own: the API hides it (404).
  await signIn(page, 'manager2');
  expect(await callApi(page, 'POST', `${MONSOON}/cancel`, { reason: 'Manager Hai thử huỷ dự án.' })).toBe(404);

  // The Admin cancels any open project with no published episode, as oversight.
  await signIn(page, 'admin');
  await page.goto(`/admin${MONSOON}`);
  await page.getByRole('button', { name: 'Huỷ dự án' }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByLabel('Lý do huỷ').fill('Kịch bản vi phạm bản quyền.');
  await dialog.getByRole('button', { name: 'Huỷ dự án' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Dự án đã bị huỷ' })).toContainText('Kịch bản vi phạm bản quyền.');
  expect((await writes(page, /\/cancel$/)).map((c) => c.user)).toEqual(['manager@aicinema.vn', 'manager2@aicinema.vn', 'admin@aicinema.vn']);
});
