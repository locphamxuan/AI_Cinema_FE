import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PlatformSignaturePanel } from '@/features/admin/components/PlatformSignaturePanel';
import { routeFetch } from '@/tests/support/routeFetch';
import { attachSignature, formOf } from '@/tests/support/signature';

const ROUTE = '/admin/platform-settings/contract-signature';

describe('PlatformSignaturePanel', () => {
  it("uploads AI Cinema's signature image to the platform settings, not to a profile", async () => {
    const calls = routeFetch({ [ROUTE]: { hasSignature: false, updatedAt: null } });
    render(<PlatformSignaturePanel />);

    expect(await screen.findByText(/Chưa có ảnh chữ ký/)).toBeInTheDocument();
    const save = screen.getByRole('button', { name: 'Lưu ảnh chữ ký' });
    expect(save).toBeDisabled();
    const file = await attachSignature(document.body, /Tải lên ảnh chữ ký/);
    await userEvent.click(save);

    await waitFor(() => {
      const sent = calls.find((c) => c.path === ROUTE && c.method === 'POST');
      expect(formOf(sent!.body).get('file')).toBe(file);
    });
  });

  it('shows the image on file and removes it', async () => {
    const calls = routeFetch({ [ROUTE]: { hasSignature: true, updatedAt: '2026-12-04T00:00:00.000Z' } });
    render(<PlatformSignaturePanel />);

    await userEvent.click(await screen.findByRole('button', { name: 'Xoá ảnh chữ ký' }));
    await waitFor(() => expect(calls.some((c) => c.path === ROUTE && c.method === 'DELETE')).toBe(true));
  });
});
