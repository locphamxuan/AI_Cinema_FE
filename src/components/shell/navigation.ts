import {
  Bell,
  BookOpenCheck,
  Bot,
  Building2,
  Clapperboard,
  Coins,
  FileCheck2,
  FilePenLine,
  FolderKanban,
  Gift,
  Headset,
  Inbox,
  LayoutDashboard,
  MonitorPlay,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { PERMISSION, type Area, type PermissionKey } from '@/lib/permissions';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Shown only to accounts holding it; none = everyone in the area. */
  permission?: PermissionKey;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

/** The sidebar of each back-office area, grouped the way the work is done (template: arhamkhnz admin dashboard). */
export const NAVIGATION: Record<Area, NavGroup[]> = {
  admin: [
    {
      label: 'Dá»± Ã¡n & sáº£n xuáº¥t',
      items: [
        { href: '/admin', label: 'Tá»•ng quan', icon: LayoutDashboard },
        { href: '/admin/projects', label: 'Dá»± Ã¡n phim', icon: FolderKanban },
        { href: '/admin/requests', label: 'Duyá»‡t yÃªu cáº§u', icon: Inbox },
        { href: '/admin/studios', label: 'Studio Ä‘á»‘i tÃ¡c', icon: Building2, permission: PERMISSION.STUDIO_MANAGE },
        { href: '/admin/movies', label: 'Quáº£n lÃ½ phim', icon: MonitorPlay },
        { href: '/admin/genres', label: 'Thá»» lÃ³i', icon: Clapperboard, permission: PERMISSION.GENRE_MANAGE },
      ],
    },
    {
      label: 'TÃ i chÃ­nh & ngÆ°á»i dÃ¹ng',
      items: [
        { href: '/admin/finance', label: 'TÃ i chÃ­nh', icon: Wallet, permission: PERMISSION.FINANCE_REPORT_READ },
        { href: '/admin/membership-plans', label: 'GÃ³i thÃ nh viÃªn & Doanh thu', icon: ScrollText },
        { href: '/admin/coin-transactions', label: 'Giao dá»‹ch Coin', icon: Coins },
        { href: '/admin/rewards', label: 'Äiá»ƒm danh & vÃ²ng quay', icon: Gift },
        { href: '/admin/profile', label: 'Há»“ sÆ¡ cÃ¡ nhÃ¢n', icon: UserRound },
        { href: '/admin/permissions', label: 'TÃ i khoáº£n & PhÃ¢n quyá»n', icon: Users },
      ],
    },
    {
      label: 'Váº­n hÃ nh',
      items: [
        { href: '/admin/support', label: 'Há»— trá»£ khÃ¡ch hÃ ng', icon: Headset, permission: PERMISSION.SUPPORT_CASE_READ },
        { href: '/admin/support/ai', label: 'Trá»£ lÃ½ AI', icon: Bot, permission: PERMISSION.SUPPORT_KNOWLEDGE_MANAGE },
        { href: '/admin/policies', label: 'ChÃ­nh sÃ¡ch', icon: ShieldCheck, permission: PERMISSION.PLATFORM_SETTINGS_MANAGE },
        { href: '/admin/notifications', label: 'ThÃ´ng bÃ¡o', icon: Bell },
        { href: '/admin/settings', label: 'CÃ i Ä‘áº·t ná»n táº£ng', icon: Settings },
      ],
    },
  ],
  manager: [
    {
      label: 'Dá»± Ã¡n phim',
      items: [
        { href: '/manager/projects', label: 'Dá»± Ã¡n cá»§a tÃ´i', icon: FolderKanban },
        { href: '/manager', label: 'Duyá»‡t phim Studio giao', icon: Clapperboard },
        { href: '/manager/projects?filter=approved', label: 'Phim báº£n cuá»‘i', icon: FileCheck2 },
        { href: '/manager/projects?filter=revising', label: 'YÃªu cáº§u chá»‰nh sá»­a', icon: FilePenLine },
      ],
    },
    {
      label: 'Äá»‘i tÃ¡c & quy Ä‘á»‹nh',
      items: [
        { href: '/manager/studios', label: 'Studio Ä‘á»‘i tÃ¡c', icon: Building2 },
        { href: '/manager/policies', label: 'ChÃ­nh sÃ¡ch', icon: BookOpenCheck, permission: PERMISSION.CONTENT_REVIEW },
      ],
    },
    { label: 'TÃ i khoáº£n', items: [{ href: '/manager/notifications', label: 'ThÃ´ng bÃ¡o', icon: Bell }, { href: '/manager/profile', label: 'Há»“ sÆ¡', icon: UserRound }] },
  ],
  staff: [
    {
      label: 'Váº­n hÃ nh',
      items: [
        { href: '/staff', label: 'Há»— trá»£ khÃ¡ch hÃ ng', icon: Headset, permission: PERMISSION.SUPPORT_CASE_READ },
        { href: '/staff/lookup', label: 'Tra cá»©u (chá»‰ Ä‘á»c)', icon: Search },
      ],
    },
    { label: 'TÃ i khoáº£n', items: [{ href: '/staff/notifications', label: 'ThÃ´ng bÃ¡o', icon: Bell }, { href: '/staff/profile', label: 'Há»“ sÆ¡', icon: UserRound }] },
  ],
};

/**
 * The menu entry a location is under: the longest href matching the path (and its query, when the href has one),
 * so /admin/support/ai lights "Trá»£ lÃ½ AI" and /reviewer/projects?filter=approved lights "Phim Final".
 */
export function activeNavHref(groups: NavGroup[], pathname: string, search = ''): string | null {
  const here = new URLSearchParams(search);
  const hrefs = groups.flatMap((g) => g.items.map((i) => i.href));
  const matches = hrefs.filter((href) => {
    const [path, query] = href.split('?');
    if (query) return pathname === path && [...new URLSearchParams(query)].every(([k, v]) => here.get(k) === v);
    // An area root (/admin) is its own overview page, not the parent of every page under it.
    if (path.split('/').length === 2) return pathname === path;
    return pathname === path || pathname.startsWith(`${path}/`);
  });
  return matches.sort((a, b) => b.length - a.length)[0] ?? null;
}


