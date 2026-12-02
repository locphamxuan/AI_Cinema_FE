import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StaffPage } from '@/features/staff/components/StaffPage';
import { StaffLookup } from '@/features/staff/components/StaffLookup';
import { failWith, routeFetch } from '@/tests/support/routeFetch';
import { signInAs } from '@/tests/support/signIn';

vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }));
afterEach(() => vi.unstubAllGlobals());
const page = <T,>(data: T[]) => ({ data, meta: { totalItems: data.length, currentPage: 1, totalPages: 1, itemsPerPage: 50 } });

describe('Staff pages', () => {
  it('opens the support desk to a Staff holding support:case.read, and says so otherwise', () => {
    signInAs('staff');
    routeFetch({});
    const { unmount } = render(<StaffPage />);
    expect(screen.getByRole('region', { name: 'Hàng chờ hỗ trợ' })).toBeInTheDocument();
    unmount();
    signInAs('staff', []);
    render(<StaffPage />);
    expect(screen.getByText(/chưa được cấp quyền hỗ trợ khách hàng/)).toBeInTheDocument();
  });

  it('lists the read-only lookups the permissions open, one tab at a time', async () => {
    signInAs('staff', ['member:ops.read']);
    routeFetch({
      '/movies': page([{ id: 'm1', title: 'Mưa Trên Phố Cũ', episodeCount: 8, genres: [] }]),
      '/users': page([{ id: 'u1', fullName: 'An', email: 'an@test.vn', isActive: false }]),
    });
    render(<StaffLookup />);
    // Default tab: films.
    expect(await screen.findByText('Mưa Trên Phố Cũ')).toBeInTheDocument();
    // Switch to the Member tab (renders only that lookup).
    await screen.findByRole('button', { name: /Thành viên/ }).then((b) => b.click());
    expect(await screen.findByText('Khoá')).toBeInTheDocument();
    // The member tab shows the email and the plan column; a member with no plan shows "Chưa đăng ký gói".
    expect(screen.getByText('an@test.vn')).toBeInTheDocument();
    expect(screen.getByText('Chưa đăng ký gói')).toBeInTheDocument();
    // The raw account ID is never shown to Staff.
    expect(screen.queryByText('u1')).not.toBeInTheDocument();
  });

  it('says a lookup failed and offers a retry instead of an empty list or an endless spinner', async () => {
    signInAs('staff', ['member:ops.read']);
    routeFetch({ '/movies': failWith(500, 'boom'), '/users': failWith(500, 'boom') });
    render(<StaffLookup />);
    expect(await screen.findByRole('button', { name: /Thử lại/ })).toBeInTheDocument();
    expect(screen.queryByText('Chưa có phim nào phát hành.')).not.toBeInTheDocument();
    await screen.findByRole('button', { name: /Thành viên/ }).then((b) => b.click());
    expect(await screen.findByRole('button', { name: /Thử lại/ })).toBeInTheDocument();
  });
});
