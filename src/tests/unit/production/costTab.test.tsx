import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from '@/components/ui/Toast';
import { CostTab } from '@/features/production/components/project/CostTab';
import { assignedProject, withProject } from '@/tests/support/projectContext';
import { failWith, routeFetch } from '@/tests/support/routeFetch';
import { signInAs } from '@/tests/support/signIn';
import type { ProjectDetail } from '@/types/production';

vi.mock('@/components/ui/Toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const cost = { budgetVnd: 200_000_000, committedVnd: 150_000_000, remainingVnd: 50_000_000 };
const project = () => assignedProject({ cost, studioHandoffs: [] } as Partial<ProjectDetail>);
const ledger = { ...cost, entries: [] };

beforeEach(() => {
  localStorage.clear();
  vi.mocked(toast.error).mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe('CostTab - budget correction (Content Manager in charge)', () => {
  beforeEach(() => signInAs('manager'));

  it('explains why a new budget below what studios hold cannot be sent', async () => {
    routeFetch({ '/projects/m1/costs': ledger });
    render(withProject(project(), <CostTab />));

    await userEvent.type(await screen.findByLabelText('Số tiền'), '140000000');
    await userEvent.type(screen.getByLabelText(/Lý do \(bắt buộc\)/), 'Hãng phim giảm giá');
    expect(screen.getByText(/không được thấp hơn phần đã cam kết với Hãng phim \(150\.000\.000/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ghi điều chỉnh' })).toBeDisabled();
  });

  it('takes the new budget, asks before writing, then sends the difference and reloads', async () => {
    const calls = routeFetch({ '/projects/m1/costs': ledger });
    const reload = vi.fn(async () => undefined);
    render(withProject(project(), <CostTab />, reload));

    await userEvent.type(await screen.findByLabelText('Số tiền'), '180000000');
    await userEvent.type(screen.getByLabelText(/Lý do \(bắt buộc\)/), 'Hãng phim giảm giá');
    await userEvent.click(screen.getByRole('button', { name: 'Ghi điều chỉnh' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/180\.000\.000/)).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ghi điều chỉnh' }));

    await waitFor(() => expect(reload).toHaveBeenCalled());
    const sent = calls.find((c) => c.method === 'POST' && c.path === '/projects/m1/costs/entries')!;
    expect(JSON.parse(sent.body as string)).toEqual({ entryType: 'CORRECTION', amountVnd: -20_000_000, reason: 'Hãng phim giảm giá' });
  });

  it('reloads the project when the budget changed meanwhile (409)', async () => {
    const reload = vi.fn(async () => undefined);
    routeFetch({ '/projects/m1/costs': ledger });
    render(withProject(project(), <CostTab />, reload));
    await screen.findByLabelText('Số tiền');
    routeFetch({ '/projects/m1/costs': ledger, '/projects/m1/costs/entries': failWith(409, 'Set the budget first') });

    await userEvent.type(screen.getByLabelText('Số tiền'), '210000000');
    await userEvent.type(screen.getByLabelText(/Lý do \(bắt buộc\)/), 'Thêm cảnh');
    await userEvent.click(screen.getByRole('button', { name: 'Ghi điều chỉnh' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Ghi điều chỉnh' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    await waitFor(() => expect(reload).toHaveBeenCalled());
  });
});

describe('CostTab - oversight (Admin)', () => {
  beforeEach(() => signInAs('admin'));

  it('shows the Admin the budget without any form to change it', async () => {
    routeFetch({ '/projects/m1/costs': ledger });
    render(withProject(project(), <CostTab />));

    expect(await screen.findByText('Tổng ngân sách')).toBeInTheDocument();
    expect(screen.queryByLabelText('Số tiền')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ghi điều chỉnh' })).toBeNull();
  });
});
