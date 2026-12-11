import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PlatformSettingsPanel } from '@/features/admin/components/PlatformSettingsPanel';
import { FinanceTab } from '@/features/production/components/project/FinanceTab';
import { isProjectTabVisible } from '@/features/production/lib/capabilities';
import { PERMISSION } from '@/lib/permissions';
import { assignedProject, withProject } from '@/tests/support/projectContext';
import { routeFetch } from '@/tests/support/routeFetch';
import { signInAs } from '@/tests/support/signIn';

vi.mock('@/components/ui/Toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
afterEach(() => vi.unstubAllGlobals());

const SETTINGS = {
  coinRateVnd: 1000,
  refundOnRemoval: true,
  defaultSvodSharePercent: 20,
  defaultTvodSharePercent: 20,
  maxSvodSharePercent: 50,
  maxTvodSharePercent: 50,
  updatedAt: '2026-12-01T00:00:00.000Z',
};

describe('Revenue-share settings', () => {
  it('saves only the rates changed, a default never above its ceiling', async () => {
    signInAs('admin');
    const calls = routeFetch({ '/platform-settings': SETTINGS });
    render(<PlatformSettingsPanel />);

    await userEvent.click(await screen.findByRole('button', { name: 'Chia doanh thu' }));
    const preset = screen.getByLabelText('Mặc định Mở khóa tập (TVOD)');
    expect(preset).toHaveValue(20);
    const save = screen.getByRole('button', { name: 'Lưu tỷ lệ chia' });
    expect(save).toBeDisabled();
    await userEvent.clear(preset);
    await userEvent.type(preset, '60');
    expect(screen.getByText('Tỷ lệ mặc định Mở khóa tập (TVOD) không được lớn hơn mức trần.')).toBeInTheDocument();
    expect(save).toBeDisabled();
    await userEvent.clear(preset);
    await userEvent.type(preset, '25');
    await userEvent.click(save);

    await waitFor(() => {
      const patch = calls.find((c) => c.path === '/platform-settings' && c.method === 'PATCH');
      expect(JSON.parse(patch!.body as string)).toEqual({ defaultTvodSharePercent: 25 });
    });
  });
});

describe('Project finance (Content Manager, read-only)', () => {
  it('shows the tab only with finance:project.read', () => {
    expect(isProjectTabVisible('finance', (p) => p === PERMISSION.FINANCE_PROJECT_READ)).toBe(true);
    expect(isProjectTabVisible('finance', () => false)).toBe(false);
  });

  it("shows the film's profit after the studio share and the share month by month", async () => {
    signInAs('manager');
    const project = assignedProject();
    routeFetch({
      [`/projects/${project.id}/finance`]: {
        film: { movieId: project.id, title: 'Mưa Sài Gòn', studioName: 'Studio Sen', createdAt: '2026-10-01T00:00:00Z', productionCostVnd: 100_000_000, episodeSalesVnd: 30_000_000, refundedVnd: 0, revenueVnd: 40_000_000, studioShareVnd: 8_000_000, profitVnd: -68_000_000 },
        months: [{ period: '2026-11', statementNumber: 'SK-202611-AB12CD34', status: 'ACKNOWLEDGED', studioName: 'Studio Sen', svodNetVnd: 10_000_000, tvodNetVnd: 30_000_000, studioShareVnd: 8_000_000 }],
      },
    });
    render(withProject(project, <FinanceTab />));

    expect(await screen.findByText('SK-202611-AB12CD34')).toBeInTheDocument();
    expect(screen.getByText('Tháng 11/2026')).toBeInTheDocument();
    expect(screen.getByText('Đã xác nhận')).toBeInTheDocument();
    expect(screen.getByText('-68.000.000 VND')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
