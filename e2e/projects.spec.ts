import { expect, signIn, test } from './fixtures';

test('ST-WEB-40 the Admin project list opens on the completed projects, with no way to create one', async ({ page }) => {
  await signIn(page, 'admin');
  await page.goto('/admin/projects');
  await expect(page.getByRole('heading', { name: /Dự án phim/ }).first()).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Hoàn tất' })).toHaveAttribute('aria-selected', 'true');
  // "Bến cảng" belongs to another Content Manager: the Admin reads every project.
  await expect(page.getByRole('heading', { name: 'Bến cảng' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ánh sáng cuối' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Mùa đông ấm' })).toHaveCount(0);
  // Only a Content Manager creates projects.
  await expect(page.getByRole('button', { name: 'Tạo dự án' })).toHaveCount(0);

  // The list narrows to one movie format: "Bến cảng" is a feature film, not a series.
  const format = page.getByLabel('Lọc theo loại phim');
  await format.selectOption({ label: 'Phim nhiều tập' });
  await expect(page.getByRole('heading', { name: 'Bến cảng' })).toHaveCount(0);
  await format.selectOption({ label: 'Phim trọn bộ' });
  await expect(page.getByRole('heading', { name: 'Bến cảng' })).toBeVisible();
});

test('smoke: each Content Manager lists only the projects in their charge', async ({ page }) => {
  await signIn(page, 'manager');
  await page.goto('/manager/projects');
  await expect(page.getByRole('heading', { name: 'Xin chào, Manager Một' })).toBeVisible();
  await expect(page.getByText('Ánh sáng cuối').first()).toBeVisible();
  await expect(page.getByText('Bến cảng')).toHaveCount(0);

  await signIn(page, 'manager2');
  await page.goto('/manager/projects');
  await expect(page.getByRole('heading', { name: 'Xin chào, Manager Hai' })).toBeVisible();
  await expect(page.getByText('Bến cảng').first()).toBeVisible();
  await expect(page.getByText('Ánh sáng cuối')).toHaveCount(0);
});
