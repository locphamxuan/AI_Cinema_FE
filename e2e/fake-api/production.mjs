// What the MF-1 routes share: finding rows, the access rules of the API (project-access.service) and the shapes the
// API answers with (project detail, episode, contract, hand-off). Every route module of the production flow uses it.
import { now, person, refuse, store, userById } from './core.mjs';

export const OPEN_PROJECT = ['DRAFT', 'IN_PRODUCTION'];
export const DELIVERY_PROJECT = ['IN_PRODUCTION', 'UNDER_REVISION'];
export const OPEN_CONTRACT = ['SENT', 'STUDIO_SIGNED', 'ADMIN_COUNTERED'];

export function findProject(db, projectId) {
  const project = db.projects.find((p) => p.id === projectId);
  if (!project) throw refuse(404, 'Movie project not found');
  return project;
}
export function findEpisode(db, episodeId) {
  const episode = db.episodes.find((e) => e.id === episodeId);
  if (!episode) throw refuse(404, 'Episode not found');
  return episode;
}

/** Whether the role of `user` holds `permission` today (the Admin may edit the role map). */
export const can = (db, user, permission) => (db.roles[user.role] ?? []).includes(permission);

/**
 * The project if `user` may act on it as `need` asks (project-access.service, 2026-11-28): read (its Content
 * Manager, or anyone holding project:read.all) or manager (only the Content Manager who owns it). Someone who may
 * not read it gets 404.
 */
export function projectFor(db, projectId, user, need = 'read') {
  const project = findProject(db, projectId);
  const owner = project.managerId === user.id;
  if (!owner && !can(db, user, 'project:read.all')) throw refuse(404, 'Movie project not found');
  if (need === 'manager' && !owner) throw refuse(403, 'Only the Content Manager in charge of this project can do that');
  return project;
}

/** The episode and its project, checked as projectFor. */
export function episodeFor(db, episodeId, user, need = 'read') {
  const episode = findEpisode(db, episodeId);
  return { episode, project: projectFor(db, episode.movieId, user, need) };
}

export function assertStatus(status, allowed, action) {
  if (!allowed.includes(status)) throw refuse(409, `Cannot ${action} while it is ${status} (expected ${allowed.join(' or ')})`);
}

export const touch = (project) => {
  project.updatedAt = now();
  project.lastActivityAt = project.updatedAt;
};

/** The production cost of a project: budget = sum of the entries, committed = fees the live hand-offs hold. */
export function costOf(db, projectId) {
  const budgetVnd = db.costEntries.filter((e) => e.projectId === projectId).reduce((sum, e) => sum + e.amountVnd, 0);
  const committedVnd = db.handoffs
    .filter((h) => h.movieId === projectId)
    .reduce((sum, h) => sum + (h.milestoneStatus === 'SUPERSEDED' ? h.forfeitedVnd : h.offeredFeeVnd), 0);
  return { budgetVnd, committedVnd, remainingVnd: budgetVnd - committedVnd };
}

export function episodeView(db, e) {
  const versions = db.media.filter((m) => m.episodeId === e.id).sort((a, b) => b.version - a.version);
  return {
    ...e,
    mediaAssets: versions.slice(0, 1).map(({ id, version, ingestStatus, durationSeconds }) => ({ id, version, ingestStatus, durationSeconds })),
  };
}

function seasonStatus(episodes) {
  if (episodes.length && episodes.every((e) => e.status === 'PUBLISHED')) return 'COMPLETED';
  if (episodes.some((e) => e.revisionStartedAt)) return 'UNDER_REVISION';
  return episodes.some((e) => e.status !== 'DRAFT') ? 'IN_PRODUCTION' : 'DRAFT';
}

function seasonsOf(db, projectId) {
  return db.seasons
    .filter((s) => s.movieId === projectId)
    .sort((a, b) => a.seasonNumber - b.seasonNumber)
    .map((s) => {
      const episodes = db.episodes.filter((e) => e.seasonId === s.id).sort((a, b) => a.episodeNumber - b.episodeNumber);
      return { ...s, status: seasonStatus(episodes), episodes: episodes.map((e) => episodeView(db, e)) };
    });
}

export function contractView(db, c) {
  const project = findProject(db, c.projectId);
  const studio = db.studios.find((s) => s.id === c.studioId);
  const handoff = c.handoffId ? db.handoffs.find((h) => h.id === c.handoffId) : null;
  return {
    ...c,
    project: { id: project.id, managerId: project.managerId, movie: { title: project.title } },
    studio: { id: studio.id, name: studio.name },
    handoff: handoff ? { id: handoff.id, milestoneStatus: handoff.milestoneStatus } : null,
    createdBy: person(userById(c.createdById)),
    adminSignedBy: person(c.adminSignedById ? userById(c.adminSignedById) : null),
  };
}

export function handoffView(db, h) {
  const studio = db.studios.find((s) => s.id === h.studioId);
  return {
    ...h,
    studio: { id: studio.id, name: studio.name, email: studio.email },
    season: null,
    createdBy: person(userById(h.createdById)),
    contracts: db.contracts
      .filter((c) => c.handoffId === h.id)
      .sort((a, b) => a.round - b.round)
      .map(({ id, round, status, costVnd }) => ({ id, round, status, costVnd })),
  };
}

export function projectDetail(db, p) {
  const seasons = seasonsOf(db, p.id);
  const revising = seasons.map((s) => ({
    seasonNumber: s.seasonNumber,
    episodeNumbers: s.episodes.filter((e) => e.revisionStartedAt).map((e) => e.episodeNumber),
  }));
  const bySeason = revising.filter((s) => s.episodeNumbers.length > 0);
  return {
    ...p,
    ideaDescription: p.ideaDescription ?? 'Một câu chuyện điện ảnh về những người trẻ ở thành phố.',
    synopsis: p.synopsis ?? null,
    defaultLanguage: p.defaultLanguage ?? 'vi',
    ageRating: p.ageRating ?? null,
    releaseYear: p.releaseYear ?? null,
    cancelReason: p.cancelReason ?? null,
    handedOffAt: p.handedOffAt ?? null,
    completedAt: null,
    cancelledAt: p.cancelledAt ?? null,
    studio: p.studioId ? db.studios.find((s) => s.id === p.studioId) : null,
    manager: person(userById(p.managerId)),
    genres: p.genres ?? [],
    seasons,
    ideaFiles: db.ideaFiles.filter((f) => f.movieId === p.id),
    studioHandoffs: db.handoffs.filter((h) => h.movieId === p.id).map((h) => handoffView(db, h)),
    cost: costOf(db, p.id),
    revision: { episodeCount: bySeason.reduce((n, s) => n + s.episodeNumbers.length, 0), bySeason },
    _count: { episodes: seasons.reduce((n, s) => n + s.episodes.length, 0) },
  };
}

/** The project row as the list shows it, with its studio and people resolved. */
export function projectSummary(db, p) {
  const detail = projectDetail(db, p);
  return {
    id: p.id,
    title: p.title,
    status: p.status,
    posterUrl: p.posterUrl ?? null,
    studio: detail.studio,
    managerId: p.managerId,
    manager: detail.manager,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    lastActivityAt: p.lastActivityAt,
    _count: detail._count,
  };
}

/** The Admins, who follow releases, take-downs, signed contracts and cancels as oversight. */
export const adminIds = () => store.db.users.filter((u) => u.role === 'ADMIN').map((u) => u.id);

/** The STUDIO login of the studio a project works with, if it has one. */
export function studioLoginOf(db, studioId) {
  const studio = db.studios.find((s) => s.id === studioId);
  return studio ? db.users.find((u) => u.role === 'STUDIO' && u.email === studio.email) ?? null : null;
}
