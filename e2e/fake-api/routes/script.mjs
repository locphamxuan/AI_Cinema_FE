// Scripts belong to episodes. Once each has a deadline and script, the Content Manager can complete them and send
// the studio its template contract; the project then locks its seasons, episodes and script files.
import { id, notify, now, on, refuse } from '../core.mjs';
import { assertStatus, costOf, projectFor, studioLoginOf, touch } from '../production.mjs';

/** A new template round cannot replace one already awaiting an answer or signed. */
export function sendTemplate(db, project, user, terms) {
  if (db.contracts.some((c) => c.projectId === project.id && ['SENT', 'STUDIO_SIGNED', 'ADMIN_COUNTERED', 'SIGNED'].includes(c.status))) {
    throw refuse(409, 'This project already has a contract');
  }
  const contract = {
    id: id(), projectId: project.id, studioId: project.studioId, handoffId: null, round: 1, previousId: null, costVnd: null,
    ceilingVnd: costOf(db, project.id).remainingVnd, proposedBy: null, status: 'SENT',
    terms: terms?.trim() || 'Hãng phim sản xuất đúng Kịch bản Final và tiến độ đã thống nhất.', adminSignedAt: null,
    adminSignedById: null, studioSignedAt: null, createdAt: now(), createdById: user.id, documents: [],
  };
  db.contracts.push(contract);
  const login = studioLoginOf(db, project.studioId);
  if (login) notify(login.id, `Hợp đồng mẫu của phim "${project.title}" đang chờ Hãng phim ký.`, '/contracts');
  return contract;
}

on('POST', '/projects/:id/script/complete', ({ db, user, params, body }) => {
  const project = projectFor(db, params.id, user, 'manager');
  assertStatus(project.status, ['DRAFT'], 'complete the script');
  if (project.scriptCompletedAt) throw refuse(409, 'The scripts were already completed');

  const studioId = body.studioId ?? project.studioId;
  if (!studioId) throw refuse(409, 'Pick the studio to send the contract to (studioId)');
  const studio = db.studios.find((s) => s.id === studioId && s.isActive);
  if (!studio) throw refuse(409, 'Pick an active studio');

  const episodes = db.episodes.filter((episode) => episode.movieId === project.id);
  if (!episodes.length) throw refuse(409, 'Plan at least one episode first');
  if (episodes.some((episode) => !episode.deliveryDeadline)) {
    throw refuse(409, 'Every episode needs a delivery deadline before the studio is contracted');
  }
  const missing = episodes.filter(
    (episode) =>
      !episode.script?.trim() &&
      !db.ideaFiles.some((file) => file.purpose === 'SCRIPT' && file.episodeId === episode.id),
  );
  if (missing.length) {
    throw refuse(409, 'Every episode needs its script (text or file) first', {
      reason: 'EPISODES_WITHOUT_SCRIPT',
      episodeNumbers: missing.map((episode) => episode.episodeNumber),
    });
  }

  const completedAt = now();
  project.studioId = studio.id;
  project.scriptCompletedAt = completedAt;
  sendTemplate(db, project, user, body.terms);
  notify(project.managerId, `Kịch bản phim "${project.title}" đã hoàn tất`, `/projects/${project.id}`, 'SCRIPT_UPDATED');
  touch(project);
  return { projectId: project.id, scriptCompletedAt: completedAt, studioId: studio.id };
}, ['CONTENT_MANAGER']);
