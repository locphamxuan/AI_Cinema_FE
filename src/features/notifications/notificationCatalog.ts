import type { WebRole } from '@/lib/permissions';

/** A section of a tab: the notification types it collects. */
export interface NotificationSection {
  key: string;
  label: string;
  types: string[];
}

export interface NotificationTab {
  key: string;
  label: string;
  description: string;
  sections: NotificationSection[];
}

const section = (key: string, label: string, ...types: string[]): NotificationSection => ({ key, label, types });

/**
 * Content Manager (2026-11-28): the projects it owns end to end - assignment, script, notes with the Admin and the
 * budget; the studio, its contract and deliveries; then review, release and broken videos. The studio no longer
 * answers a brief or mails films: the milestones move on their own, so there is nothing to notify for them.
 */
const MANAGER_TABS: NotificationTab[] = [
  {
    key: 'project',
    label: 'Dự án',
    description: 'Dự án được giao hoặc chuyển đi, kịch bản, trao đổi với Admin, ngân sách và dự án bị huỷ.',
    sections: [
      section('assign', 'Giao dự án', 'PROJECT_ASSIGNED', 'PROJECT_CANCELLED'),
      section('script', 'Kịch bản', 'SCRIPT_UPDATED'),
      section('notes', 'Trao đổi ý tưởng', 'PROJECT_NOTE'),
      section('budget', 'Ngân sách sản xuất', 'COST_BUDGET_CHANGED'),
    ],
  },
  {
    key: 'studio',
    label: 'Studio & hợp đồng',
    description: 'Chọn và đổi Studio, hợp đồng, tập Studio nộp trên Studio Web, trễ hạn và lỗi gửi email.',
    sections: [
      section('contract', 'Studio & hợp đồng', 'STUDIO_SELECTED', 'STUDIO_HANDOFF_SENT', 'CONTRACT_UPDATED'),
      section('delivery', 'Nộp tập', 'MEDIA_SUBMITTED', 'MEDIA_READY'),
      section('late', 'Trễ hạn', 'EPISODE_OVERDUE'),
      section('mail', 'Lỗi gửi email', 'BRIEF_EMAIL_FAILED'),
    ],
  },
  {
    key: 'release',
    label: 'Phát hành & hệ thống',
    description: 'Nhãn AI, kiểm tra tuân thủ, Phim bản cuối bị trả lại, phát hành (cả lần lỗi), lỗi video và link video hỏng.',
    sections: [
      section('review', 'Duyệt nội dung', 'AI_LABEL_APPLIED', 'COMPLIANCE_PASSED', 'FINAL_FILM_REJECTED'),
      section('published', 'Phát hành', 'EPISODE_PUBLISHED', 'EPISODE_UNPUBLISHED', 'EPISODE_RELEASE_FAILED'),
      section('media', 'Lỗi video', 'MEDIA_FAILED', 'HLS_LINK_DEAD'),
    ],
  },
];

/** Staff and Admin: support cases the AI handed over, cases assigned to them and Member replies (MF-5). */
const SUPPORT_TAB: NotificationTab = {
  key: 'support',
  label: 'Hỗ trợ khách hàng',
  description: 'Yêu cầu hỗ trợ AI chuyển cho nhân viên, yêu cầu được giao cho bạn và Member trả lời.',
  sections: [
    section('escalated', 'AI chuyển nhân viên', 'SUPPORT_CASE_ESCALATED'),
    section('assigned', 'Được giao', 'SUPPORT_CASE_ASSIGNED'),
    section('replied', 'Member trả lời', 'SUPPORT_MEMBER_REPLIED'),
  ],
};

const STAFF_TABS: NotificationTab[] = [SUPPORT_TAB];

/** Admin (oversight): notes on the projects, signed contracts, releases, take-downs, late or dead deliveries, cancels. */
const ADMIN_TABS: NotificationTab[] = [
  {
    key: 'projects',
    label: 'Giám sát dự án',
    description: 'Trao đổi ý tưởng, hợp đồng đã ký, phát hành và gỡ tập, tập trễ hạn, link video hỏng và dự án bị huỷ.',
    sections: [
      section('notes', 'Trao đổi ý tưởng', 'PROJECT_NOTE'),
      section('contract', 'Hợp đồng', 'CONTRACT_UPDATED'),
      section('published', 'Phát hành', 'EPISODE_PUBLISHED', 'EPISODE_UNPUBLISHED'),
      section('status', 'Tiến độ & sự cố', 'PROJECT_CANCELLED', 'EPISODE_OVERDUE', 'HLS_LINK_DEAD'),
    ],
  },
  SUPPORT_TAB,
];

export function notificationTabsFor(role: WebRole | undefined): NotificationTab[] {
  if (role === 'admin') return ADMIN_TABS;
  if (role === 'staff') return STAFF_TABS;
  return MANAGER_TABS;
}

export const typesOf = (tab: NotificationTab) => tab.sections.flatMap((s) => s.types);