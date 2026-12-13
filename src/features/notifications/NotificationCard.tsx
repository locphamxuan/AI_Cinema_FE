'use client';

import { Badge, type BadgeProps } from '@/components/ui/Badge';
import { NOTIFICATION_TYPE_LABEL } from '@/features/production/lib/labels';
import { formatDateTime } from '@/lib/format';
import type { AppNotification } from '@/types/production';

/** Something broke or was turned back: shown in the destructive tone. */
const PROBLEM = new Set([
  'PROJECT_STOPPED',
  'MEDIA_FAILED',
  'EPISODE_OVERDUE',
  'HLS_LINK_DEAD',
  'FINAL_FILM_REJECTED',
  'EPISODE_RELEASE_FAILED',
]);
const DONE = new Set(['MEDIA_READY', 'EPISODE_PUBLISHED', 'CONTRACT_VALUE_EARNED']);

/** The category badge of a notification, by its type. */
function badgeOf(type: string): { label: string; tone: BadgeProps['tone'] } {
  const label = NOTIFICATION_TYPE_LABEL[type] ?? 'Hệ thống';
  if (PROBLEM.has(type)) return { label, tone: 'rose' };
  if (DONE.has(type)) return { label, tone: 'emerald' };
  if (type.startsWith('SUPPORT_')) return { label, tone: 'blue' };
  return { label, tone: 'neutral' };
}

/** Format relative time */
function formatTimeAgo(isoString: string): string {
  try {
    const diffMs = Date.now() - new Date(isoString).getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    if (diffMins < 1) return 'Vừa xong';
    if (diffMins < 60) return `${diffMins} phút trước`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} giờ trước`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays} ngày trước`;
    return formatDateTime(isoString);
  } catch {
    return formatDateTime(isoString);
  }
}

interface NotificationCardProps {
  item: AppNotification;
  href: string | null;
  onOpen: () => void;
  /** Show the "Xem chi tiết" hint when the notification leads somewhere; the Admin centre leaves it out. */
  showLink?: boolean;
}

/** One notification in the center: category badge, unread marker, and a link hint when it leads somewhere. */
export function NotificationCard({ item, href, onOpen, showLink = true }: NotificationCardProps) {
  const isUnread = !item.readAt;
  const badge = badgeOf(item.type?.toUpperCase() ?? '');

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
      className={`group relative rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 p-4 sm:p-5 transition-all duration-200 cursor-pointer border ${
        isUnread
          ? 'bg-primary/[0.04] border-primary/25 hover:border-primary/40 shadow-xs'
          : 'bg-card border-border hover:bg-card-hover'
      }`}
    >
      {/* Unread indicator ribbon */}
      {isUnread && (
        <span className="absolute top-4 left-2 w-1.5 h-8 rounded-full bg-primary" />
      )}

      <div className="flex items-start gap-4 ml-1">

        {/* Content block */}
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge tone={badge.tone}>{badge.label}</Badge>
              {isUnread && (
                <Badge tone="blue" dot>
                  Mới
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-xs text-muted-foreground/70 font-medium">
              <span>{formatTimeAgo(item.createdAt)}</span>
            </div>
          </div>

          {/* Title */}
          <h3
            className={`text-sm leading-snug ${
              isUnread
                ? 'font-bold text-foreground'
                : 'font-semibold text-secondary-foreground'
            }`}
          >
            {item.title}
          </h3>

          {/* Body / Detail snippet */}
          {item.body && (
            <p className="text-xs text-muted-foreground leading-relaxed font-normal">
              {item.body}
            </p>
          )}

          {/* Footer timestamp and link action */}
          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] tabular-nums text-muted-foreground/70">
              {formatDateTime(item.createdAt)}
            </span>

            {href && showLink && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary underline-offset-4 group-hover:underline">
                <span>Xem chi tiết</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
