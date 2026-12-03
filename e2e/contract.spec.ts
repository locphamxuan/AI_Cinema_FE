import type { APIRequestContext, Page } from '@playwright/test';
import { apiAs, callApi, expect, signIn, SIGNATURE_PNG_PATH, test, writes } from './fixtures';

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

test('ST-WEB-11 the studio proposes, the Content Manager counters in whole thousands, both sign and production starts', async ({ page, request }) => {
  const { studio, roundId } = await finalScriptApproved(request);
  await studio('POST', `/studio-portal/contracts/${roundId}/propose`, { costVnd: '180000000' }, true);

  await signIn(page, 'manager');
  await page.goto(`/manager${ALLEY}?tab=contract`);
  const first = rounds(page).filter({ hasText: 'Vòng 1' });
  await expect(first.getByText('Hãng phim đã ký, chờ Quản lý nội dung')).toBeVisible();
  await expect(first.getByText(/Chi phí Hãng phim báo giá: 180\.000\.000/)).toBeVisible();
  await first.getByRole('button', { name: 'Đề xuất giá khác' }).click();

  // An amount that is not whole thousands is flagged under the field while the cursor stays in it.
  const price = first.getByLabel('Giá mới', { exact: true });
  await price.pressSequentially('150000500');
  await expect(first.getByText('Nhập số tiền dương, là bội số của 1.000 ₫ (ví dụ 120.000.000).')).toBeVisible();
  await expect(price).toBeFocused();
  await expect(first.getByRole('button', { name: 'Gửi giá cho Hãng phim' })).toBeDisabled();
  await price.fill('150.000.000');
  await first.getByLabel('Ảnh chữ ký AI Cinema cho giá mới').setInputFiles(SIGNATURE_PNG_PATH);
  await first.getByRole('button', { name: 'Gửi giá cho Hãng phim' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Ký và gửi giá' }).click();
  await expect(page.getByText('Đã gửi mức giá mới cho Hãng phim')).toBeVisible();
  const second = rounds(page).filter({ hasText: 'Vòng 2' });
  await expect(second.getByText('Quản lý nội dung đề xuất giá mới, chờ Hãng phim')).toBeVisible();
  const [counter] = await writes(page, /\/counter$/);
  expect(counter).toMatchObject({ user: 'manager@aicinema.vn', body: { costVnd: '150000000', files: [{ field: 'file', contentType: 'image/png' }] } });

  // The studio signs the Content Manager's price on Studio Web: the round carries both signatures.
  const [, next] = await (await apiAs(request, 'manager'))('GET', `${ALLEY}/contracts`);
  await studio('POST', `/studio-portal/contracts/${next.id}/sign`, {}, true);
  await page.reload();
  await expect(second.getByText('Đã ký đủ 2 bên')).toBeVisible();
  await expect(first.getByText('Đã thay bằng vòng mới')).toBeVisible();
  await expect(second.getByText('Đã tự động giao việc cho Hãng phim')).toBeVisible();
  await expect(page.getByLabel('Tiến độ từng mùa').getByText('Chờ Hãng phim giao')).toBeVisible();
  await page.getByRole('tab', { name: 'Mùa & tập phim' }).click();
  await expect(page.getByRole('cell', { name: 'Chờ Hãng phim giao' })).toHaveCount(2);
});

test('ST-WEB-12 the Admin reads the rounds and signed PDFs but cannot decide; another Content Manager cannot reach them', async ({ page }) => {
  await signIn(page, 'admin');
  await page.goto(`/admin${LIGHT}?tab=contract`);
  const signed = rounds(page).filter({ hasText: 'Vòng 1' });
  await expect(signed.getByText('Đã ký đủ 2 bên')).toBeVisible();
  await expect(signed.getByText(/Chi phí Hãng phim báo giá: 100\.000\.000/)).toBeVisible();
  await expect(signed.getByRole('button', { name: 'Bản hoàn tất (đủ 2 chữ ký)' })).toBeVisible();
  await expect(signed.getByRole('button', { name: 'Bản Hãng phim đã ký' })).toBeVisible();
  await expect(page.getByText('Bạn chỉ xem các vòng thương lượng.', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: /Đồng ý và ký|Đề xuất giá khác/ })).toHaveCount(0);

  await signIn(page, 'manager2');
  expect(await callApi(page, 'GET', `${LIGHT}/contracts`)).toBe(404);
});

test('ST-WEB-13 a studio change sends the new studio only the brief and supersedes the open round', async ({ page }) => {
  await signIn(page, 'manager');
  const change = async (name: string, email: string, reason: string) => {
    await page.getByRole('button', { name: 'Đổi Hãng phim', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Tên Hãng phim').fill(name);
    await dialog.getByLabel('Email Hãng phim').fill(email);
    await dialog.getByLabel('Phí đề xuất').fill('90.000.000');
    await dialog.getByLabel(/Lý do đổi Hãng phim/).fill(reason);
    await dialog.getByRole('button', { name: 'Đổi Hãng phim', exact: true }).click();
    await expect(page.getByText('Đã đổi Hãng phim, gửi bản yêu cầu và hợp đồng mẫu cho Hãng phim mới').last()).toBeVisible();
  };
  await page.goto(`/manager${LIGHT}?tab=studio`);
  await change('Nova Studio', 'nova@studio.vn', 'Lumen chậm tiến độ hai tuần.');

  const timeline = page.getByRole('region', { name: 'Dòng thời gian Hãng phim' });
  const nova = timeline.getByRole('listitem').filter({ hasText: 'nova@studio.vn' });
  await expect(nova.getByText('Đã gửi bản yêu cầu').first()).toBeVisible();
  await expect(nova.getByText('Lý do đổi Hãng phim: Lumen chậm tiến độ hai tuần.')).toBeVisible();
  // The new studio gets the brief PDF and nothing else; the old studio's materials stay with its hand-off.
  await expect(nova.getByRole('button', { name: 'Tải bản yêu cầu' })).toBeVisible();
  await expect(nova.getByRole('button', { name: /^Tải / })).toHaveCount(1);
  const lumen = timeline.getByRole('listitem').filter({ hasText: 'studio@aicinema.vn' });
  await expect(lumen.getByText('Đã đổi Hãng phim')).toBeVisible();

  // Changing again before Nova signed closes Nova's open round.
  await change('Sao Studio', 'sao@studio.vn', 'Nova không nhận lịch sản xuất.');
  await page.getByRole('tab', { name: 'Hợp đồng' }).click();
  const novaRound = page.getByRole('region', { name: 'Hợp đồng với Hãng phim Nova Studio' }).getByRole('listitem');
  await expect(novaRound.getByText('Đã thay bằng vòng mới')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Hợp đồng với Hãng phim Sao Studio' }).getByText('Đã gửi Hãng phim, chờ Hãng phim ký')).toBeVisible();
});

test('ST-WEB-33 the Content Manager countersigns with a signature image after a PDF is refused before sending', async ({ page, request }) => {
  const { studio, roundId } = await finalScriptApproved(request);
  await studio('POST', `/studio-portal/contracts/${roundId}/propose`, {}, true);

  await signIn(page, 'manager');
  await page.goto(`/manager${ALLEY}?tab=contract`);
  const round = rounds(page).filter({ hasText: 'Vòng 1' });
  await expect(round.getByText('Hãng phim đã ký, chờ Quản lý nội dung')).toBeVisible();
  const signature = round.getByLabel('Ảnh chữ ký AI Cinema (ký theo giá Hãng phim)');
  await signature.setInputFiles({ name: 'hop-dong.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
  await expect(round.getByRole('alert')).toHaveText('Ảnh chữ ký phải là file PNG hoặc JPG.');
  await expect(round.getByRole('button', { name: 'Đồng ý và ký' })).toBeDisabled();

  await signature.setInputFiles(SIGNATURE_PNG_PATH);
  await expect(round.getByRole('img', { name: 'Xem trước chữ ký' })).toBeVisible();
  await round.getByRole('button', { name: 'Đồng ý và ký' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Đồng ý và ký' }).click();
  await expect(page.getByText('Đã ký, hợp đồng hoàn tất')).toBeVisible();
  await expect(round.getByText('Đã ký đủ 2 bên')).toBeVisible();

  // Only the PNG was sent; the round now offers the studio's copy, AI Cinema's and the one with both signatures.
  const signs = await writes(page, /\/contracts\/[^/]+\/sign$/);
  expect(signs).toHaveLength(1);
  expect(signs[0].user).toBe('manager@aicinema.vn');
  expect(signs[0].body).toMatchObject({ files: [{ field: 'file', fileName: 'signature.png', contentType: 'image/png' }] });
  for (const copy of ['Bản Hãng phim đã ký', 'Bản AI Cinema ký', 'Bản hoàn tất (đủ 2 chữ ký)']) {
    await expect(round.getByRole('button', { name: copy })).toBeVisible();
  }
  const download = page.waitForEvent('download');
  await round.getByRole('button', { name: 'Bản hoàn tất (đủ 2 chữ ký)' }).click();
  expect((await download).suggestedFilename()).toBe('hop-dong-final.pdf');
});
