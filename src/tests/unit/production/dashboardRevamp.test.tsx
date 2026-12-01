import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { notificationTabsFor, typesOf } from '@/features/notifications/notificationCatalog';
import { NOTIFICATION_TYPE_LABEL } from '@/features/production/lib/labels';
import { pageOf } from '@/components/data/Pager';
import { downloadFile } from '@/features/production/lib/download';

const toastError = vi.hoisted(() => vi.fn());
vi.mock('@/components/ui/Toast', () => ({ toast: { error: toastError, success: vi.fn() } }));

beforeEach(() => {
  localStorage.clear();
  toastError.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe('downloadFile', () => {
  it('says so instead of failing silently when the file cannot be read', async () => {
    expect(await downloadFile(async () => null, 'brief.pdf')).toBe(false);
    expect(toastError).toHaveBeenCalledWith('Không tải được file', expect.any(String));
  });

  it('saves the file through a link kept in the page until it was clicked', async () => {
    const createObjectURL = vi.fn(() => 'blob:x');
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect(document.body.contains(this)).toBe(true);
      expect(this.download).toBe('kich-ban.docx');
    });
    expect(await downloadFile(async () => new Blob(['x']), 'kich-ban.docx')).toBe(true);
    expect(click).toHaveBeenCalledOnce();
    click.mockRestore();
  });
});

describe('notification tabs', () => {
  it('splits the Content Manager inbox into project, studio and release, and the Admin one into oversight and support', () => {
    expect(notificationTabsFor('manager').map((t) => t.key)).toEqual(['project', 'studio', 'release']);
    const [projectTab, studioTab, releaseTab] = notificationTabsFor('manager');
    expect(typesOf(projectTab)).toEqual(expect.arrayContaining(['PROJECT_STOPPED', 'PROJECT_ASSIGNED', 'SCRIPT_UPDATED', 'PROJECT_NOTE', 'COST_BUDGET_CHANGED']));
    expect(typesOf(projectTab)).not.toContain('MEDIA_SUBMITTED');
    expect(typesOf(studioTab)).toEqual(
      expect.arrayContaining(['MEDIA_SUBMITTED', 'MEDIA_READY', 'EPISODE_OVERDUE', 'STUDIO_HANDOFF_SENT', 'CONTRACT_UPDATED']),
    );
    expect(typesOf(releaseTab)).toEqual(expect.arrayContaining(['FINAL_FILM_REJECTED', 'EPISODE_PUBLISHED', 'HLS_LINK_DEAD']));
    expect(notificationTabsFor('admin').map((t) => t.key)).toEqual(['projects', 'support']);
  });

  it('files none of the notifications the backend no longer sends', () => {
    const gone = [
      'STUDIO_ACCEPTED',
      'STUDIO_DECLINED',
      'STUDIO_MILESTONE_CHANGED',
      'STUDIO_FILM_SENT',
      'CHANGE_REQUESTED',
      'CHANGE_RESOLVED',
      'COST_REQUESTED',
      'COST_REQUEST_APPROVED',
      'COST_REQUEST_REJECTED',
      'PRICE_CHANGE_REQUEST',
      'PRICE_OUT_OF_RANGE',
      'EPISODE_ASSIGNED',
      'EPISODE_NOTE',
      'SUB_EXPIRING',
      'AI_LABEL_APPLIED',
      'COMPLIANCE_PASSED',
      'FINAL_FILM_CONFIRMED',
    ];
    for (const role of ['manager', 'staff', 'admin'] as const) {
      const types = notificationTabsFor(role).flatMap(typesOf);
      for (const type of gone) expect(types).not.toContain(type);
    }
  });

  it('files the oversight notifications the backend sends the Admin, and no project work', () => {
    const admin = typesOf(notificationTabsFor('admin')[0]);
    expect(admin).toEqual(
      expect.arrayContaining(['PROJECT_NOTE', 'CONTRACT_UPDATED', 'PROJECT_CANCELLED', 'PROJECT_STOPPED', 'EPISODE_PUBLISHED', 'EPISODE_UNPUBLISHED', 'EPISODE_OVERDUE', 'HLS_LINK_DEAD']),
    );
    expect(admin).not.toContain('SCRIPT_UPDATED');
    // A studio email the Admin sent (final script, contract) that could not be delivered comes back to that Admin.
    expect(admin).toContain('BRIEF_EMAIL_FAILED');
  });

  it('gives every filed notification type a plain Vietnamese badge', () => {
    for (const role of ['manager', 'staff', 'admin'] as const) {
      for (const type of notificationTabsFor(role).flatMap(typesOf)) expect(NOTIFICATION_TYPE_LABEL[type]).toBeTruthy();
    }
  });
});

it('pages a list the API returns whole', () => {
  expect(pageOf([1, 2, 3, 4, 5, 6, 7], 2, 3)).toEqual({ rows: [4, 5, 6], totalPages: 3 });
  expect(pageOf([], 1, 3)).toEqual({ rows: [], totalPages: 1 });
});

