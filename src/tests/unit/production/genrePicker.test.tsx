import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GenrePicker } from '@/features/production/components/shared/GenrePicker';
import { signInAs } from '@/tests/support/signIn';
import { useAppStore } from '@/store/useAppStore';
import { fakeResponse } from '@/tests/support/fakeResponse';

const page = (data: unknown[]) => ({ data, meta: { totalItems: data.length, currentPage: 1, totalPages: 1, itemsPerPage: 100 } });

beforeEach(() => {
  localStorage.clear();
  useAppStore.setState({ isAuthenticated: false, user: null });
});
afterEach(() => vi.unstubAllGlobals());

describe('GenrePicker', () => {
  it('keeps an archived genre the film already has, marked, and lets it only be taken off', async () => {
    signInAs('manager');
    vi.stubGlobal('fetch', vi.fn(async () => fakeResponse(page([{ id: 'g1', name: 'Hành động' }]), 200)));
    const onChange = vi.fn();
    render(
      <GenrePicker
        value={['g1', 'old']}
        onChange={onChange}
        current={[
          { id: 'g1', name: 'Hành động' },
          { id: 'old', name: 'Tâm lý' },
        ]}
      />,
    );

    const archived = await screen.findByRole('button', { name: 'Tâm lý (ngừng dùng)' });
    expect(archived).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(archived);
    expect(onChange).toHaveBeenCalledWith(['g1']);
    // Only the Admin adds genres, on the genre page: the project form offers no way to create one.
    expect(screen.queryByLabelText('Tên thể loại mới')).not.toBeInTheDocument();
  });
});
