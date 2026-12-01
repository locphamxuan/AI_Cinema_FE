// Work on one project before and around production (MF-1 §1): seasons and episodes, idea files, notes on the idea
// and cancelling. The Content Manager in charge does all of it; the Admin writes notes and cancels as oversight.
import { id, notify, now, on, refuse, userById } from '../core.mjs';
import { OPEN_PROJECT, adminIds, assertStatus, can, episodeFor, episodeView, projectFor, studioLoginOf, touch } from '../production.mjs';

/** The extensions the API takes for idea and synopsis files (idea-file.service IDEA_FILE_KINDS). */
const IDEA_EXTENSIONS = ['.pdf', '.doc', '.docx', '.rtf', '.txt', '.xlsx', '.pptx', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.avif', '.mp4', '.m4v', '.mov', '.webm', '.mkv', '.avi'];

function newEpisode(db, movieId, seasonId, input, episodeNumber) {
  if (!String(input.title ?? '').trim()) throw refuse(400, 'Give the episode a title');
  if (!input.deliveryDeadline) throw refuse(400, 'Set the delivery deadline of the episode');
  const episode = {
    id: id(), movieId, seasonId, episodeNumber, title: input.title.trim(), synopsis: input.synopsis ?? null, script: input.script ?? null,
    thumbnailUrl: null, status: 'DRAFT', targetDurationSeconds: input.targetDurationSeconds, deliveryDeadline: input.deliveryDeadline,
    dueDate: null, expectedReleaseDate: input.expectedReleaseDate ?? null, approvedMediaAssetId: null, coinPrice: null,
    isFreeForMember: false, finalConfirmedAt: null, finalConfirmedById: null, finalRejectionNote: null,
    revisionStartedAt: null, createdAt: now(), updatedAt: now(),
  };
  db.episodes.push(episode);
  return episode;
}

// ---- Cancelling: its Content Manager, or the Admin as oversight (BR-39) ----
on('POST', '/projects/:id/cancel', ({ db, params, body, user }) => {
  const project = projectFor(db, params.id, user, can(db, user, 'project:oversee') ? 'read' : 'manager');
  assertStatus(project.status, OPEN_PROJECT, 'cancel the project');
  if (!String(body.reason ?? '').trim()) throw refuse(400, 'Give the reason for cancelling');
  if (db.episodes.some((e) => e.movieId === project.id && e.status === 'PUBLISHED')) {
    throw refuse(409, 'An episode of this project was already published (BR-39)');
  }
  Object.assign(project, { status: 'CANCELLED', cancelReason: body.reason.trim(), cancelledAt: now() });
  for (const c of db.contracts.filter((x) => x.projectId === project.id && ['SENT', 'STUDIO_SIGNED', 'ADMIN_COUNTERED'].includes(x.status))) c.status = 'SUPERSEDED';
  const studio = studioLoginOf(db, project.studioId);
  for (const who of [project.managerId, studio?.id, ...adminIds()].filter((u) => u && u !== user.id)) {
    notify(who, `Dự án phim "${project.title}" đã bị huỷ`, `/projects/${project.id}`, 'PROJECT_CANCELLED');
  }
  touch(project);
}, ['ADMIN', 'CONTENT_MANAGER']);

// Stop a project the studio signed for (it may have released episodes): STOPPED with its reason, open rounds withdrawn.
on('POST', '/projects/:id/stop', ({ db, params, body, user }) => {
  const project = projectFor(db, params.id, user, can(db, user, 'project:oversee') ? 'read' : 'manager');
  assertStatus(project.status, OPEN_PROJECT, 'stop the project');
  if (!String(body.reason ?? '').trim()) throw refuse(400, 'Give the reason for stopping');
  // As the BE: with no signed contract, stopping cancels the project.
  const signed = db.contracts.some((c) => c.projectId === project.id && c.status === 'SIGNED');
  const done = signed ? { status: 'STOPPED', stopReason: body.reason.trim(), stoppedAt: now() } : { status: 'CANCELLED', cancelReason: body.reason.trim(), cancelledAt: now() };
  Object.assign(project, done);
  for (const c of db.contracts.filter((x) => x.projectId === project.id && ['SENT', 'STUDIO_SIGNED', 'ADMIN_COUNTERED'].includes(x.status))) c.status = 'SUPERSEDED';
  const studio = studioLoginOf(db, project.studioId);
  for (const who of [project.managerId, studio?.id, ...adminIds()].filter((u) => u && u !== user.id)) {
    notify(who, `Dự án phim "${project.title}" ${signed ? 'đã dừng' : 'đã bị huỷ'}`, `/projects/${project.id}`, signed ? 'PROJECT_STOPPED' : 'PROJECT_CANCELLED');
  }
  touch(project);
}, ['ADMIN', 'CONTENT_MANAGER']);

on('GET', '/projects/:id/events', ({ db, user, params }) => (projectFor(db, params.id, user), []));

// ---- Seasons and episodes (the Content Manager in charge, while the project is open) ----
on('POST', '/projects/:id/seasons', ({ db, user, params, body }) => {
  const project = projectFor(db, params.id, user, 'manager');
  assertStatus(project.status, OPEN_PROJECT, 'add a season');
  const seasons = db.seasons.filter((s) => s.movieId === project.id);
  const season = {
    id: id(), movieId: project.id, seasonNumber: seasons.length + 1, title: body.title ?? null,
    releaseStartDate: body.releaseStartDate ?? null, releaseEndDate: body.releaseEndDate ?? null,
  };
  if (!(body.episodes ?? []).length) throw refuse(400, 'A season needs at least one episode');
  db.seasons.push(season);
  let next = db.episodes.filter((e) => e.movieId === project.id).length + 1;
  for (const input of body.episodes) newEpisode(db, project.id, season.id, input, next++);
  touch(project);
  return season;
}, ['CONTENT_MANAGER']);

on('POST', '/seasons/:id/episodes', ({ db, user, params, body }) => {
  const season = db.seasons.find((s) => s.id === params.id);
  if (!season) throw refuse(404, 'Season not found');
  const project = projectFor(db, season.movieId, user, 'manager');
  assertStatus(project.status, OPEN_PROJECT, 'add an episode');
  const episode = newEpisode(db, project.id, season.id, body, db.episodes.filter((e) => e.movieId === project.id).length + 1);
  touch(project);
  return episodeView(db, episode);
}, ['CONTENT_MANAGER']);

on('PATCH', '/episodes/:id', ({ db, user, params, body }) => {
  const { episode, project } = episodeFor(db, params.id, user, 'manager');
  assertStatus(project.status, OPEN_PROJECT, 'edit an episode');
  if (project.scriptCompletedAt) throw refuse(409, 'The scripts were already completed');
  if (body.title !== undefined && !String(body.title).trim()) throw refuse(400, 'Give the episode a title');
  if (body.script !== undefined && body.script !== null && typeof body.script !== 'string') {
    throw refuse(400, 'The episode script must be text');
  }
  if (typeof body.script === 'string' && body.script.length > 200_000) throw refuse(400, 'The episode script is too long');

  for (const field of ['title', 'synopsis', 'targetDurationSeconds', 'deliveryDeadline', 'expectedReleaseDate', 'script']) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      episode[field] = field === 'title' ? String(body[field]).trim() : body[field];
    }
  }
  episode.updatedAt = now();
  touch(project);
  return episodeView(db, episode);
}, ['CONTENT_MANAGER']);

// ---- Idea and synopsis files ----
on('POST', '/projects/:id/idea-files', ({ db, user, params, body, query }) => {
  const file = body.files?.find((f) => f.field === 'file');
  if (!file?.size) throw refuse(400, 'Attach a file in the "file" field');
  const project = projectFor(db, params.id, user, 'manager');
  assertStatus(project.status, OPEN_PROJECT, 'add idea files');
  const purpose = query.get('purpose') ?? 'IDEA';
  const episodeId = query.get('episodeId');
  if ((purpose === 'SCRIPT') !== Boolean(episodeId)) {
    throw refuse(400, 'A SCRIPT file needs its episodeId, and only a SCRIPT file takes one');
  }
  if (purpose === 'SCRIPT' && project.scriptCompletedAt) throw refuse(409, 'The scripts were already completed');
  if (episodeId && !db.episodes.some((episode) => episode.id === episodeId && episode.movieId === project.id)) {
    throw refuse(404, 'Episode not found in this project');
  }
  const extension = file.fileName.slice(file.fileName.lastIndexOf('.')).toLowerCase();
  if (!IDEA_EXTENSIONS.includes(extension)) {
    throw refuse(400, `The file must be one of ${IDEA_EXTENSIONS.join(', ')}, and its content must match its extension`);
  }
  const versions = db.ideaFiles.filter((f) => f.movieId === project.id && f.fileName === file.fileName);
  const saved = {
    id: id(), movieId: project.id, episodeId: episodeId ?? null, fileName: file.fileName, purpose, version: versions.length + 1,
    mimeType: file.contentType, sizeBytes: file.size, createdAt: now(),
  };
  db.ideaFiles.push(saved);
  touch(project);
  return saved;
}, ['CONTENT_MANAGER']);

// ---- Notes on the idea (the Content Manager in charge and the Admin) ----
const notesOf = (db, projectId) =>
  db.notes.filter((n) => n.projectId === projectId).map((n) => {
    const author = userById(n.authorId);
    return { id: n.id, message: n.message, createdAt: n.createdAt, author: { id: author.id, fullName: author.fullName, role: author.role } };
  });
on('GET', '/projects/:id/notes', ({ db, user, params }) => notesOf(db, projectFor(db, params.id, user).id));
on('POST', '/projects/:id/notes', ({ db, user, params, body }) => {
  const project = projectFor(db, params.id, user);
  assertStatus(project.status, [...OPEN_PROJECT, 'UNDER_REVISION'], 'send a note');
  if (project.managerId !== user.id && !can(db, user, 'project:oversee')) {
    throw refuse(403, 'Only the Admin and the Content Manager write on the project');
  }
  const message = String(body.message ?? '').trim();
  if (!message) throw refuse(400, 'Write a message');
  db.notes.push({ id: id(), projectId: project.id, authorId: user.id, message, createdAt: now() });
  for (const who of [project.managerId, ...adminIds()].filter((u) => u !== user.id)) {
    notify(who, `Trao đổi mới về ý tưởng phim "${project.title}"`, `/projects/${project.id}`, 'PROJECT_NOTE');
  }
  return notesOf(db, project.id);
}, ['ADMIN', 'CONTENT_MANAGER']);

/** STUDIO logins of a studio: the account whose email is the studio's. */
on('GET', '/studios/:id/accounts', ({ db, params }) => {
  const studio = db.studios.find((s) => s.id === params.id);
  if (!studio) throw refuse(404, 'Studio not found');
  return db.users
    .filter((u) => u.role === 'STUDIO' && u.email === studio.email)
    .map((u) => ({ id: u.id, email: u.email, fullName: u.fullName, role: u.role, isActive: u.isActive, studioId: studio.id, createdAt: u.createdAt }));
}, ['ADMIN']);

