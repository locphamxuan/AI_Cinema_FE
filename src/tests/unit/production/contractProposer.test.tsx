import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ContractTab } from '@/features/production/components/project/ContractTab';
import { assignedProject, withProject } from '@/tests/support/projectContext';
import { routeFetch } from '@/tests/support/routeFetch';
import { signInAs } from '@/tests/support/signIn';

vi.mock('@/components/ui/Toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

/** A round the studio signed with its own price, 150 M. */
const round = {
  id: 'c1',
  projectId: 'm1',
  studioId: 'st1',
  handoffId: null,
  round: 1,
  previousId: null,
  costVnd: 150_000_000,
  proposedBy: 'STUDIO',
  status: 'STUDIO_SIGNED',
  terms: 'Giao đúng hạn',
  adminSignedAt: null,
  adminSignedBy: null,
  studioSignedAt: '2026-11-04T00:00:00.000Z',
  createdAt: '2026-11-03T00:00:00.000Z',
  studio: { id: 'st1', name: 'Lumen Studio' },
  handoff: null,
};
const SIGNATURE = { '/me/signature': { hasSignature: true, updatedAt: '2026-12-04T00:00:00.000Z' } };

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

/** Owner, 05/12/2026: the template is AI Cinema's offer at the budget; another price only answers the studio's own. */
describe('contract price proposer', () => {
  it('never offers another price on the template, already the offer of AI Cinema at the budget (05/12/2026)', async () => {
    signInAs('manager');
    const template = { ...round, status: 'SENT', costVnd: null, proposedBy: null, studioSignedAt: null };
    routeFetch({ ...SIGNATURE, '/projects/m1/contracts': [template] });
    render(withProject(assignedProject(), <ContractTab />));

    expect(await screen.findByText('AI Cinema (Quản lý nội dung)')).toBeInTheDocument();
    expect(screen.getByText('bằng ngân sách sản xuất')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đề xuất giá khác' })).not.toBeInTheDocument();
  });

  it('only countersigns a studio that signed the budget printed on the template', async () => {
    signInAs('manager');
    const accepted = { ...round, costVnd: 200_000_000, ceilingVnd: 200_000_000, proposedBy: 'ADMIN' };
    routeFetch({ ...SIGNATURE, '/projects/m1/contracts': [accepted] });
    render(withProject(assignedProject(), <ContractTab />));

    expect(await screen.findByRole('button', { name: 'Đồng ý và ký' })).toBeInTheDocument();
    expect(screen.getByText('AI Cinema (Quản lý nội dung)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đề xuất giá khác' })).not.toBeInTheDocument();
  });

  it('offers another price once the studio named its own', async () => {
    signInAs('manager');
    routeFetch({ ...SIGNATURE, '/projects/m1/contracts': [round] });
    render(withProject(assignedProject(), <ContractTab />));

    expect(await screen.findByRole('button', { name: 'Đề xuất giá khác' })).toBeInTheDocument();
    expect(screen.getByText('Hãng phim')).toBeInTheDocument();
  });
});
