import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from '@/components/ui/Toast';
import { IdeaFileAttachments } from '@/features/production/components/project/IdeaFileAttachments';
import { assignedProject, withProject } from '@/tests/support/projectContext';
import { failWith, routeFetch } from '@/tests/support/routeFetch';
import type { IdeaFile } from '@/types/production';

vi.mock('@/components/ui/Toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const file = (overrides: Partial<IdeaFile>): IdeaFile => ({
  id: 'f1',
  fileName: 'y-tuong.pdf',
  purpose: 'IDEA',
  version: 2,
  mimeType: 'application/pdf',
  sizeBytes: 2048,
  createdAt: '2026-11-01T00:00:00.000Z',
  ...overrides,
});

const project = () =>
  assignedProject({ ideaFiles: [file({}), file({ id: 'f2', fileName: 'tom-tat.docx', purpose: 'SYNOPSIS', version: 1 })] });

const panel = (canManage: boolean, reload = vi.fn(async () => undefined), purpose: 'IDEA' | 'SYNOPSIS' = 'IDEA') =>
  withProject(project(), <IdeaFileAttachments canManage={canManage} purpose={purpose} />, reload);

beforeEach(() => {
  vi.mocked(toast.error).mockClear();
  vi.mocked(toast.success).mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe('IdeaFileAttachments', () => {
  it('lists only the files of its purpose, with their version', () => {
    routeFetch({});
    render(panel(false));
    expect(screen.getByText('y-tuong.pdf')).toBeInTheDocument();
    expect(screen.getByText(/· v2 ·/)).toBeInTheDocument();
    expect(screen.queryByText('tom-tat.docx')).not.toBeInTheDocument();
  });

  it('gives a viewer who cannot manage downloads but no upload or delete', () => {
    routeFetch({});
    render(panel(false));
    expect(screen.getByRole('button', { name: 'Tải về y-tuong.pdf' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Đính kèm/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Xoá / })).not.toBeInTheDocument();
  });

  it('uploads a file with its purpose and reloads the project', async () => {
    const calls = routeFetch({ '/projects/m1/idea-files': file({ id: 'f3', purpose: 'SYNOPSIS' }) });
    const reload = vi.fn(async () => undefined);
    const { container } = render(panel(true, reload, 'SYNOPSIS'));

    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    await userEvent.upload(input, new File(['nội dung'], 'tom-tat-2.txt', { type: 'text/plain' }));

    await waitFor(() => expect(reload).toHaveBeenCalled());
    const sent = calls.find((c) => c.path === '/projects/m1/idea-files')!;
    expect(sent.method).toBe('POST');
    expect(((sent.body as FormData).get('file') as File).name).toBe('tom-tat-2.txt');
    expect(toast.success).toHaveBeenCalledWith('Đã tải lên tệp tóm tắt');
  });

  it('refuses a file above 100 MB before sending it', async () => {
    const calls = routeFetch({});
    const { container } = render(panel(true));
    const big = new File(['x'], 'phim-dai.mp4', { type: 'video/mp4' });
    Object.defineProperty(big, 'size', { value: 101 * 1024 * 1024 });

    await userEvent.upload(container.querySelector('input[type="file"]') as HTMLInputElement, big);

    expect(toast.error).toHaveBeenCalledWith('Tệp quá lớn', expect.stringContaining('tối đa 100 MB'));
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
  });

  it('asks before deleting a version, then deletes it', async () => {
    const calls = routeFetch({ '/projects/m1/idea-files/f1': null });
    const reload = vi.fn(async () => undefined);
    render(panel(true, reload));

    await userEvent.click(screen.getByRole('button', { name: 'Xoá y-tuong.pdf v2' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('không còn đi kèm bản yêu cầu gửi Hãng phim');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xoá tệp' }));

    await waitFor(() => expect(reload).toHaveBeenCalled());
    expect(calls.some((c) => c.path === '/projects/m1/idea-files/f1' && c.method === 'DELETE')).toBe(true);
  });

  it('shows the refusal, reloads the stale project and keeps the dialog when the delete fails', async () => {
    routeFetch({ '/projects/m1/idea-files/f1': failWith(409, 'Cannot remove idea files while the project is STOPPED') });
    const reload = vi.fn(async () => undefined);
    render(panel(true, reload));

    await userEvent.click(screen.getByRole('button', { name: 'Xoá y-tuong.pdf v2' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xoá tệp' }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Không thực hiện được',
        'Không thể xoá tệp ý tưởng khi dự án đang ở trạng thái Đã dừng. Màn hình đã được tải lại.',
      ),
    );
    // The project changed meanwhile (409): it is loaded again so the screen shows its real state.
    expect(reload).toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('says so when a file cannot be downloaded', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }));
    render(panel(false));
    await userEvent.click(screen.getByRole('button', { name: 'Tải về y-tuong.pdf' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Không tải về được tệp', expect.any(String)));
  });
});
