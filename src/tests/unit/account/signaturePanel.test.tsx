import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { SignaturePanel } from '@/features/account/SignaturePanel';
import { routeFetch } from '@/tests/support/routeFetch';
import { attachSignature, formOf } from '@/tests/support/signature';

describe('SignaturePanel', () => {
  it('uploads the signature image the contracts are signed with', async () => {
    const calls = routeFetch({ '/me/signature': { hasSignature: false, updatedAt: null } });
    render(<SignaturePanel />);

    expect(await screen.findByText(/Chưa có ảnh chữ ký/)).toBeInTheDocument();
    const save = screen.getByRole('button', { name: 'Lưu ảnh chữ ký' });
    expect(save).toBeDisabled();
    const file = await attachSignature(document.body, /Tải ảnh chữ ký/);
    await userEvent.click(save);

    await waitFor(() => {
      const sent = calls.find((c) => c.path === '/me/signature' && c.method === 'POST');
      expect(formOf(sent!.body).get('file')).toBe(file);
    });
  });

  it('shows the image on file and removes it', async () => {
    const calls = routeFetch({ '/me/signature': { hasSignature: true, updatedAt: '2026-12-04T00:00:00.000Z' } });
    render(<SignaturePanel />);

    await userEvent.click(await screen.findByRole('button', { name: 'Xoá ảnh chữ ký' }));
    await waitFor(() => expect(calls.some((c) => c.path === '/me/signature' && c.method === 'DELETE')).toBe(true));
  });
});
