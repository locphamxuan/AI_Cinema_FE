import { AREAS, homeAreaOf, type Area, type WebRole } from '@/lib/permissions';

/**
 * Where the sign-in page may send the browser after login: only a path of this site. `//evil.com` and
 * `/\evil.com` are read by browsers as another host, so they are refused (no open redirect).
 */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || !next.startsWith('/')) return null;
  if (next.startsWith('//') || next.startsWith('/\\')) return null;
  return next;
}

/**
 * The page to open after signing in: the page that sent the browser to /login (`?next=`) only when it is the page of
 * this role's own area, otherwise the role's own area. Without this a stale `?next=/staff` sent the next account that
 * signed in (say an Admin) to the Staff dashboard, and a stale `?next=/admin` sent everyone else to "Bạn không có
 * quyền vào trang này". Comparing with the role's home area (not merely the areas it may enter) makes every role land
 * on its own dashboard after signing out and signing in again as another role.
 */
export function landingFor(role: WebRole | undefined, next: string | null | undefined, home: string | undefined): string | undefined {
  const target = safeNext(next);
  if (!target) return home;
  const area = (Object.keys(AREAS) as Area[]).find((a) => target === AREAS[a].path || target.startsWith(`${AREAS[a].path}/`) || target.startsWith(`${AREAS[a].path}?`));
  if (!area) return target;
  return homeAreaOf(role) === area ? target : home;
}

/** `/login?next=<the current page>`, so signing in comes back here with the whole query. */
export function loginUrlFor(pathWithQuery: string): string {
  return `/login?next=${encodeURIComponent(pathWithQuery)}`;
}
