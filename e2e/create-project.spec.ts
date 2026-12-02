import { expect, signIn, test, writes } from './fixtures';

test('ST-WEB-04 a Content Manager creates a project with idea, genre and budget, and owns it', async ({ page }) => {
  await signIn(page, 'manager');
  await page.goto('/manager/projects');
  await page.getByRole('button', { name: 'Tạo dự án' }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Tạo dự án phim')).toBeVisible();
  // No Reviewer or Creator to pick: whoever creates the project is in charge of it.
  await expect(dialog.getByLabel(/Reviewer|Creator/)).toHaveCount(0);
  await dialog.getByLabel('Tên phim').fill('Dự án thử nghiệm');
  await dialog.getByLabel('Loại phim').selectOption({ label: 'Phim nhiều tập' });
  await dialog.getByLabel(/Ý tưởng phim/).fill('Một câu chuyện thử nghiệm dài hơn hai mươi ký tự.');

  // Pick the first genre chip (the genre list loads from the API).
  const genre = dialog.locator('[role="group"]').first().getByRole('button').first();
  await expect(genre).toBeVisible();
  await genre.click();
  await dialog.getByLabel(/Ngân sách sản xuất/).fill('200.000.000');

  await dialog.getByRole('button', { name: 'Tạo dự án' }).click();
  await expect(page.getByText('Đã tạo dự án')).toBeVisible();
  await expect(page).toHaveURL(/\/manager\/projects\/[0-9a-f-]{36}/);
  await expect(page.getByRole('heading', { name: 'Dự án thử nghiệm' })).toBeVisible();
  await expect(page.getByText('Manager Một').first()).toBeVisible();
  const [created] = await writes(page, /^\/projects$/);
  expect(created).toMatchObject({ user: 'manager@aicinema.vn', body: { title: 'Dự án thử nghiệm', projectType: 'EPISODIC_SERIES', budgetVnd: 200_000_000 } });
  expect(created.body).not.toHaveProperty('managerId');
});
