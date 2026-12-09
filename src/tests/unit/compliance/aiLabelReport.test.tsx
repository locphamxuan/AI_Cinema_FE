import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AiLabelReportTab, defaultPeriod, vietnamDay } from '@/features/compliance/AiLabelReportTab';
import { NAVIGATION } from '@/components/shell/navigation';
import { PERMISSION } from '@/lib/permissions';
import { routeFetch } from '@/tests/support/routeFetch';

afterEach(() => vi.unstubAllGlobals());

const REPORT = {
  range: { from: '2026-11-30T17:00:00.000Z', to: '2026-12-09T16:59:59.999Z' },
  summary: {
    labelsApplied: 2,
    labelsPublished: 1,
    labelsWithdrawn: 0,
    compliancePassed: 1,
    complianceFailed: 1,
    publishedEpisodes: 3,
    publishedWithValidLabel: 2,
  },
  publishedWithoutValidLabel: [
    { episodeId: 'e9', episodeNumber: 4, movieId: 'm2', movieTitle: 'Sông Đà', missing: 'an AI label (BR-40)' },
  ],
  events: [
    {
      id: 'log-1',
      at: '2026-12-05T03:00:00.000Z',
      action: 'AI_LABEL_APPLIED',
      actionLabel: 'Gắn / đổi nhãn AI',
      actorName: 'Lan',
      actorRole: 'CONTENT_MANAGER',
      movieId: 'm1',
      movieTitle: 'Mưa Sài Gòn',
      episodeId: 'e1',
      episodeNumber: 1,
      labelType: 'AI_GENERATED',
      labelText: 'Phim do AI tạo',
      policyVersion: '1.0',
      legalBasis: 'Điều 44 Luật số 134/2025/QH15',
      detail: 'Hãng phim đề xuất: AI_GENERATED',
    },
    {
      id: 'log-2',
      at: '2026-12-06T03:00:00.000Z',
      action: 'AI_LABEL_PUBLISHED',
      actionLabel: 'Nhãn AI hiển thị công khai',
      actorName: null,
      actorRole: null,
      movieId: 'm1',
      movieTitle: 'Mưa Sài Gòn',
      episodeId: 'e1',
      episodeNumber: 1,
      labelType: 'AI_GENERATED',
      labelText: 'Phim do AI tạo',
      policyVersion: '1.0',
      legalBasis: null,
      detail: null,
    },
  ],
};

describe('AI label report period', () => {
  it('reads days in Vietnam and defaults to the last 30 days', () => {
    expect(vietnamDay(new Date('2026-12-08T18:00:00Z'))).toBe('2026-12-09');
    expect(defaultPeriod(new Date('2026-12-09T03:00:00Z'))).toEqual({ from: '2026-11-10', to: '2026-12-09' });
  });
});

describe('AI label report (Admin only)', () => {
  it('is in the Admin sidebar only, behind compliance:report.read', () => {
    const admin = NAVIGATION.admin.flatMap((g) => g.items).find((i) => i.href === '/admin/compliance');
    expect(admin).toMatchObject({ label: 'Báo cáo nhãn AI', permission: PERMISSION.COMPLIANCE_REPORT_READ });
    expect(NAVIGATION.manager.flatMap((g) => g.items).some((i) => i.href.includes('compliance'))).toBe(false);
  });

  it('shows the live check, the counts and the trail of the period', async () => {
    const calls = routeFetch({ '/admin/compliance/ai-labels': REPORT });
    render(<AiLabelReportTab />);

    expect(await screen.findByText('2/3')).toBeInTheDocument();
    expect(screen.getByText('Có tập cần gắn lại nhãn')).toBeInTheDocument();
    expect(screen.getByText('Sông Đà · Tập 4')).toBeInTheDocument();
    expect(screen.getByText('1 lượt công khai, 0 lượt gỡ')).toBeInTheDocument();
    expect(screen.getByText('Gắn / đổi nhãn AI')).toBeInTheDocument();
    expect(screen.getByText('Hệ thống')).toBeInTheDocument();
    expect(screen.getByText('Quản lý nội dung')).toBeInTheDocument();
    expect(screen.getAllByText('Do AI tạo · Chính sách v1.0')).toHaveLength(2);
    expect(calls[0].search.get('from')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('asks again for the chosen period and exports it as CSV', async () => {
    const calls = routeFetch({ '/admin/compliance/ai-labels': REPORT, '/admin/compliance/ai-labels.csv': 'csv' });
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() }));
    render(<AiLabelReportTab />);
    await screen.findByText('2/3');

    const from = screen.getByLabelText('Từ ngày');
    await userEvent.clear(from);
    await userEvent.type(from, '2026-12-01');
    await screen.findByText('2/3');
    expect(calls.some((c) => c.path === '/admin/compliance/ai-labels' && c.search.get('from') === '2026-12-01')).toBe(true);

    await userEvent.click(screen.getByRole('button', { name: /Xuất CSV/ }));
    expect(calls.some((c) => c.path === '/admin/compliance/ai-labels.csv' && c.search.get('from') === '2026-12-01')).toBe(true);
  });
});
