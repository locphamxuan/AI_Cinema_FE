import type { APIRequestContext, Locator, Page } from '@playwright/test';
import { apiAs, callApi, expect, signIn, SIGNATURE_PNG_PATH, test, withSignature, writes } from './fixtures';

const ALLEY = '/projects/11111111-1111-4111-8111-000000000005';
const LIGHT = '/projects/11111111-1111-4111-8111-000000000001';
const alleyEpisode = (n: number) => `44444444-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** "Hẻm nhỏ" up to the template contract: its Content Manager sets the budget and completes both episode scripts. */
async function finalScriptApproved(request: APIRequestContext) {
  const manager = await apiAs(request, 'manager');
  await manager('POST', `${ALLEY}/costs/entries`, { entryType: 'BUDGET', amountVnd: 200_000_000 });
  await manager('PATCH', `/episodes/${alleyEpisode(10)}`, { script: 'CẢNH 1 - NGOẠI. HẺM - ĐÊM' });
  await manager('PATCH', `/episodes/${alleyEpisode(11)}`, { script: 'CẢNH 1 - NỘI. NHÀ AN - SÁNG' });
  await manager('POST', `${ALLEY}/script/complete`);
  const [round] = await manager('GET', `${ALLEY}/contracts`);
  return { studio: await apiAs(request, 'studio'), roundId: round.id as string };
}

const rounds = (page: Page) => page.getByRole('region', { name: 'Hợp đồng với Hãng phim Lumen Studio' }).getByRole('listitem');
/** The value section of a round: label/value rows ("Giá trị hợp đồng", "Bên đề xuất giá", "Hoa hồng"). */
const value = (round: Locator) => round.getByRole('region', { name: 'Giá trị & hoa hồng' });
/** Older rounds fold under "Các vòng trước (N)" (12/12/2026); the newest round stays open. */
const showEarlierRounds = (page: Page) => page.getByText(/^Các vòng trước \(\d+\)$/).click();

test('ST-WEB-11 the studio proposes, the Content Manager counters a cost and a commission, both sign and production starts', async ({ page, request }) => {
  const { studio, roundId } = await finalScriptApproved(request);
  await studio('POST', `/studio-portal/contracts/${roundId}/propose`, { costVnd: '180000000' }, true);
  await withSignature(request, 'admin');

  await signIn(page, 'manager');
  await page.goto(`/manager${ALLEY}?tab=contract`);
  const first = rounds(page).filter({ hasText: 'Vòng 1' });
  await expect(first.getByText('Hãng phim đã ký, chờ Quản lý nội dung')).toBeVisible();
  await expect(value(first)).toContainText(/Giá trị hợp đồng\s*180\.000\.000/);
  await expect(value(first)).toContainText(/Bên đề xuất giá\s*Hãng phim/);
  await expect(value(first)).toContainText(/Hoa hồng\s*20% doanh thu mở khóa tập/);
  await first.getByRole('button', { name: 'Đề xuất giá / hoa hồng khác' }).click();

  // An amount that is not whole thousands is flagged under the field while the cursor stays in it.
  const price = first.getByLabel('Giá trị hợp đồng mới', { exact: true });
  await price.fill('');
  await price.pressSequentially('150000500');
  await expect(first.getByText('Nhập số tiền dương, là bội số của 1.000 ₫ (ví dụ 120.000.000).')).toBeVisible();
  await expect(price).toBeFocused();
  const send = first.getByRole('button', { name: 'Gửi đề xuất cho Hãng phim' });
  await expect(send).toBeDisabled();
  await price.fill('150.000.000');
  // A commission outside 0-100% is flagged too; any other one may be offered, there is no ceiling (11/12/2026).
  const commission = first.getByLabel('Hoa hồng mở khóa tập', { exact: true });
  await commission.fill('101');
  await expect(first.getByText('Nhập số nguyên từ 0 đến 100.')).toBeVisible();
  await expect(send).toBeDisabled();
  await commission.fill('85');
  await expect(first.getByText('Khi ký, hệ thống tự ghép ảnh chữ ký AI Cinema trong Cài đặt nền tảng vào ô Bên A của hợp đồng.')).toBeVisible();
  await send.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Ký và gửi đề xuất' }).click();
  await expect(page.getByText('Đã gửi đề xuất mới cho Hãng phim')).toBeVisible();
  const second = rounds(page).filter({ hasText: 'Vòng 2' });
  await expect(second.getByText('Quản lý nội dung đề xuất giá mới, chờ Hãng phim')).toBeVisible();
  const [counter] = await writes(page, /\/counter$/);
  // AI Cinema's signature image is the platform's (11/12/2026): the request carries only the offer.
  expect(counter).toMatchObject({ user: 'manager@aicinema.vn', body: { costVnd: 150_000_000, commissionPercent: 85 } });
  expect(counter.body).not.toHaveProperty('files');

  // The studio signs the Content Manager's price on Studio Web: the round carries both signatures.
  const [, next] = await (await apiAs(request, 'manager'))('GET', `${ALLEY}/contracts`);
  await studio('POST', `/studio-portal/contracts/${next.id}/sign`, {}, true);
  await page.reload();
  await expect(second.getByText('Đã ký đủ 2 bên')).toBeVisible();
  await expect(second.getByText(/Hệ thống đã giao việc cho Hãng phim/)).toBeVisible();
  // Round 1 now folds under the earlier rounds.
  await expect(first).toBeHidden();
  await showEarlierRounds(page);
  await expect(first.getByText('Đã thay bằng vòng mới')).toBeVisible();
  await expect(page.getByLabel('Tiến độ từng mùa').getByText('Chờ Hãng phim giao')).toBeVisible();
  // "Hẻm nhỏ" is a series, so its tab is "Tập phim" (12/12/2026).
  await page.getByRole('tab', { name: 'Tập phim', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'Chờ Hãng phim giao' })).toHaveCount(2);
});

test('ST-WEB-12 the Admin reads the rounds and signed PDFs but cannot decide; another Content Manager cannot reach them', async ({ page }) => {
  await signIn(page, 'admin');
  await page.goto(`/admin${LIGHT}?tab=contract`);
  const signed = rounds(page).filter({ hasText: 'Vòng 1' });
  await expect(signed.getByText('Đã ký đủ 2 bên')).toBeVisible();
  await expect(value(signed)).toContainText(/Giá trị hợp đồng\s*100\.000\.000/);
  await expect(signed.getByRole('button', { name: 'Bản hoàn tất (đủ 2 chữ ký)' })).toBeVisible();
  await expect(signed.getByRole('button', { name: 'Bản Hãng phim đã ký' })).toBeVisible();
  await expect(page.getByText(/Quản lý nội dung phụ trách ký Bên A.*Bạn chỉ xem\./)).toBeVisible();
  await expect(page.getByRole('button', { name: /Đồng ý và ký|Đề xuất giá/ })).toHaveCount(0);

  await signIn(page, 'manager2');
  expect(await callApi(page, 'GET', `${LIGHT}/contracts`)).toBe(404);
});

test('ST-WEB-13 a studio change names the new studio on the project and supersedes the open round', async ({ page }) => {
  await signIn(page, 'manager');
  const change = async (name: string, email: string, reason: string) => {
    await page.getByRole('button', { name: 'Đổi Hãng phim', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Tên Hãng phim').fill(name);
    await dialog.getByLabel('Email Hãng phim').fill(email);
    await dialog.getByLabel('Giá trị hợp đồng đề xuất').fill('90.000.000');
    await dialog.getByLabel(/Lý do đổi Hãng phim/).fill(reason);
    await dialog.getByRole('button', { name: 'Đổi Hãng phim', exact: true }).click();
    await expect(page.getByText('Đã đổi Hãng phim, gửi bản yêu cầu và hợp đồng mẫu cho Hãng phim mới').last()).toBeVisible();
  };
  await page.goto(`/manager${LIGHT}?tab=studio`);
  await change('Nova Studio', 'nova@studio.vn', 'Lumen chậm tiến độ hai tuần.');

  // The tab shows only the project's studio now (04/12/2026): no studio timeline nor hand-off downloads.
  const studio = page.getByRole('region', { name: 'Hãng phim của dự án' });
  await expect(studio.getByText('Nova Studio')).toBeVisible();
  await expect(studio.getByText('nova@studio.vn')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Dòng thời gian Hãng phim' })).toHaveCount(0);

  // Changing again before Nova signed closes Nova's open round.
  await change('Sao Studio', 'sao@studio.vn', 'Nova không nhận lịch sản xuất.');
  await page.getByRole('tab', { name: 'Hợp đồng' }).click();
  const novaRound = page.getByRole('region', { name: 'Hợp đồng với Hãng phim Nova Studio' }).getByRole('listitem');
  await expect(novaRound.getByText('Đã thay bằng vòng mới')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Hợp đồng với Hãng phim Sao Studio' }).getByText('Đã gửi Hãng phim, chờ Hãng phim ký')).toBeVisible();
});

test("ST-WEB-33 the Admin saves AI Cinema's signature image in the platform settings, a PDF refused, and the Content Manager countersigns with it", async ({ page, request }) => {
  const { studio, roundId } = await finalScriptApproved(request);
  await studio('POST', `/studio-portal/contracts/${roundId}/propose`, {}, true);

  // AI Cinema's signature is the platform's (11/12/2026): no staff profile keeps one, the API refuses them.
  await signIn(page, 'manager');
  await page.goto('/manager/profile');
  await expect(page.getByLabel(/ảnh chữ ký/)).toHaveCount(0);
  expect(await callApi(page, 'GET', '/me/signature')).toBe(403);

  // The Admin has no profile page (12/12/2026): the signature lives only in the platform settings.
  await signIn(page, 'admin');
  expect(await callApi(page, 'GET', '/me/signature')).toBe(403);
  await page.goto('/admin/settings');
  await page.getByRole('button', { name: 'Hợp đồng (Bên A)' }).click();
  const signature = page.getByLabel('Tải lên ảnh chữ ký');
  await signature.setInputFiles({ name: 'hop-dong.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
  await expect(page.getByRole('alert').filter({ hasText: 'Ảnh chữ ký phải là file PNG hoặc JPG.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Lưu ảnh chữ ký' })).toBeDisabled();
  await signature.setInputFiles(SIGNATURE_PNG_PATH);
  await expect(page.getByRole('img', { name: 'Xem trước chữ ký' })).toBeVisible();
  await page.getByRole('button', { name: 'Lưu ảnh chữ ký' }).click();
  await expect(page.getByRole('img', { name: 'Ảnh chữ ký hiện tại' })).toBeVisible();

  await signIn(page, 'manager');
  await page.goto(`/manager${ALLEY}?tab=contract`);
  const round = rounds(page).filter({ hasText: 'Vòng 1' });
  await expect(round.getByText('Hãng phim đã ký, chờ Quản lý nội dung')).toBeVisible();
  await expect(round.getByText('Khi ký, hệ thống tự ghép ảnh chữ ký AI Cinema trong Cài đặt nền tảng', { exact: false })).toBeVisible();
  await round.getByRole('button', { name: 'Đồng ý và ký' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Đồng ý và ký' }).click();
  await expect(page.getByText('Đã ký, hợp đồng hoàn tất')).toBeVisible();
  await expect(round.getByText('Đã ký đủ 2 bên')).toBeVisible();

  // Only the platform's image went up, once; signing sends no file, and the round offers all three signed copies.
  const uploads = (await writes(page, /^\/admin\/platform-settings\/contract-signature$/)).filter((w) => w.user === 'admin@aicinema.vn');
  expect(uploads).toHaveLength(1);
  expect(uploads[0].body).toMatchObject({ files: [{ field: 'file', fileName: 'signature.png', contentType: 'image/png' }] });
  const signs = await writes(page, /\/contracts\/[^/]+\/sign$/);
  expect(signs).toHaveLength(1);
  expect(signs[0].user).toBe('manager@aicinema.vn');
  expect(signs[0].body).not.toHaveProperty('files');
  for (const copy of ['Bản Hãng phim đã ký', 'Bản AI Cinema đã ký', 'Bản hoàn tất (đủ 2 chữ ký)']) {
    await expect(round.getByRole('button', { name: copy })).toBeVisible();
  }
  const download = page.waitForEvent('download');
  await round.getByRole('button', { name: 'Bản hoàn tất (đủ 2 chữ ký)' }).click();
  expect((await download).suggestedFilename()).toBe('hop-dong-final.pdf');
});
