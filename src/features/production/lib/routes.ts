import type { WebRole } from '@/lib/permissions';

/** Production lives under /manager for Content Managers and /admin for the overseeing Admin. */
export type ProductionBase = '/manager' | '/admin';

export function productionBaseFor(role: WebRole | undefined): ProductionBase {
  return role === 'admin' ? '/admin' : '/manager';
}

export function baseFromPath(pathname: string): ProductionBase {
  return pathname.startsWith('/admin') ? '/admin' : '/manager';
}

export const productionPaths = {
  list: (base: ProductionBase) => `${base}/projects`,
  project: (base: ProductionBase, movieId: string, tab?: string) =>
    `${base}/projects/${movieId}${tab ? `?tab=${tab}` : ''}`,
  episode: (base: ProductionBase, movieId: string, episodeId: string) => `${base}/projects/${movieId}/episodes/${episodeId}`,
};

/**
 * Turns the link a backend notification carries (`/projects/:id/episodes/:id`, `/projects/:id/studio`,
 * `/admin/price-alerts`, …) into a page of this web app for the signed-in role.
 */
export function notificationHref(
  link: string | null,
  role: WebRole | undefined,
  payload?: { projectId?: string; episodeId?: string },
): string | null {
  const base = productionBaseFor(role);
  if (!link) {
    if (payload?.projectId) {
      return payload.episodeId
        ? productionPaths.episode(base, payload.projectId, payload.episodeId)
        : productionPaths.project(base, payload.projectId);
    }
    return null;
  }
  if (link.startsWith('/admin/price-alerts')) return '/admin/settings?tab=price-alerts';
  // MF-5: a support case opens in the support desk of the account's own area.
  const supportCase = /^\/admin\/support\/conversations\/([^/?#]+)/.exec(link);
  if (supportCase) return `${role === 'admin' ? '/admin/support' : '/staff'}?case=${supportCase[1]}`;
  if (link === '/contracts' || link.startsWith('/contracts')) {
    return payload?.projectId ? productionPaths.project(base, payload.projectId, 'contract') : `${base}/projects`;
  }
  const match = /^\/projects\/([^/?#]+)(?:\/(episodes)\/([^/?#]+)|\/([a-z-]+))?/.exec(link);
  if (!match) return link.startsWith('/') ? link : null;
  const [, movieId, , episodeId, section] = match;
  if (episodeId) return productionPaths.episode(base, movieId, episodeId);
  const tab = section === 'change-requests' ? 'changes' : section;
  return productionPaths.project(base, movieId, tab);
}
