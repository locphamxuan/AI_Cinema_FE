// Movie projects (MF-1, 2026-11-28): a Content Manager creates a project and owns it; the Admin reads every project,
// reassigns its Content Manager and may cancel it as oversight.
import { id, notify, now, on, paged, refuse } from '../core.mjs';
import { OPEN_CONTRACT, can, contractView, findProject, projectDetail, projectFor, projectSummary, touch } from '../production.mjs';

const SORT = { 'updatedAt:DESC': (a, b) => b.updatedAt.localeCompare(a.updatedAt) };

/** The projects `user` may list, filtered and sorted as the query asks. */
function listed(db, user, query) {
  let items = can(db, user, 'project:read.all') ? db.projects : db.projects.filter((p) => p.managerId === user.id);
  const status = query.get('filter.status');
  if (status) {
    const want = status.replace(/^\$(eq|in):/, '').split(',');
    items = items.filter((p) => want.includes(p.status));
  }
  const projectType = query.get('filter.projectType');
  if (projectType) items = items.filter((p) => p.projectType === projectType.replace(/^\$eq:/, ''));
  const search = query.get('search');
  if (search) items = items.filter((p) => p.title.toLowerCase().includes(search.toLowerCase()));
  return [...items].sort(SORT[query.get('sortBy')] ?? SORT['updatedAt:DESC']);
}

on('GET', '/projects', ({ db, user, query }) => paged(listed(db, user, query).map((p) => projectSummary(db, p)), query));

/** Each project with its script, episodes and open contract round, for the dashboards (GET /projects/pipeline). */
on('GET', '/projects/pipeline', ({ db, user, query }) =>
  paged(
    listed(db, user, query).map((p) => {
      const script = db.scripts.find((s) => s.projectId === p.id);
      const open = db.contracts.filter((c) => c.projectId === p.id && OPEN_CONTRACT.includes(c.status)).at(-1);
      return {
        ...projectSummary(db, p),
        genres: p.genres ?? [],
        script: script ? { status: script.status, currentVersion: script.currentVersion, latestVersionAt: script.versions.at(-1)?.createdAt ?? null } : null,
        episodes: db.episodes
          .filter((e) => e.movieId === p.id)
          .sort((a, b) => a.episodeNumber - b.episodeNumber)
          .map(({ id: eid, episodeNumber, title, status, finalConfirmedAt, coinPrice, updatedAt }) => ({ id: eid, episodeNumber, title, status, finalConfirmedAt, coinPrice, updatedAt })),
        contract: open ? contractView(db, open) : null,
      };
    }),
    query,
  ),
);

on('POST', '/projects', ({ db, user, body }) => {
  const title = String(body.title ?? '').trim();
  if (!title) throw refuse(400, 'The project needs a title');
  if (!['FEATURE_FILM', 'EPISODIC_SERIES', 'MULTI_SEASON'].includes(body.projectType)) throw refuse(400, 'projectType must be one of the movie formats');
  const project = {
    id: id(),
    title,
    projectType: body.projectType,
    status: 'DRAFT',
    posterUrl: null,
    studioId: body.studioId ?? null,
    managerId: user.id,
    ideaDescription: body.ideaDescription ?? '',
    synopsis: body.synopsis ?? null,
    ageRating: body.ageRating ?? null,
    releaseYear: body.releaseYear ?? null,
    genres: db.genres.filter((g) => (body.genreIds ?? []).includes(g.id)),
    createdAt: now(),
    updatedAt: now(),
    lastActivityAt: now(),
  };
  if (body.budgetVnd) {
    db.costEntries.push({ id: id(), projectId: project.id, entryType: 'BUDGET', amountVnd: Number(body.budgetVnd), reason: null, createdAt: now(), createdById: user.id, request: null });
  }
  db.projects.unshift(project);
  return projectDetail(db, project);
}, ['CONTENT_MANAGER']);

on('GET', '/projects/:id', ({ db, user, params }) => projectDetail(db, projectFor(db, params.id, user)));

/** Oversight: the Admin hands the project to another active Content Manager, with a reason both of them read. */
on('POST', '/projects/:id/manager', ({ db, user, params, body }) => {
  if (!can(db, user, 'project:oversee')) throw refuse(403, 'You do not have permission to do this');
  const project = findProject(db, params.id);
  const reason = String(body.reason ?? '').trim();
  if (!reason) throw refuse(400, 'Give the reason for the change');
  if (project.managerId === body.managerId) throw refuse(400, 'This Content Manager already owns the project');
  const next = db.users.find((u) => u.id === body.managerId && u.role === 'CONTENT_MANAGER' && u.isActive);
  if (!next) throw refuse(400, 'Pick an active Content Manager account');
  const previous = project.managerId;
  project.managerId = next.id;
  notify(next.id, `Bạn được giao phụ trách dự án phim "${project.title}"`, `/projects/${project.id}`, 'PROJECT_ASSIGNED');
  notify(previous, `Dự án phim "${project.title}" đã được giao cho người khác phụ trách`, `/projects/${project.id}`, 'PROJECT_ASSIGNED');
  touch(project);
}, ['ADMIN']);

on('GET', '/genres', ({ db, query }) => paged(db.genres, query));
on('POST', '/genres', ({ db, body }) => {
  const name = String(body.name ?? '').trim();
  const found = db.genres.find((g) => g.name.toLowerCase() === name.toLowerCase());
  if (found) return found;
  const genre = { id: `g-${db.genres.length + 1}`, name, description: null };
  db.genres.push(genre);
  return genre;
});
