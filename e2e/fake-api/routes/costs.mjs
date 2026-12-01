// Production cost in VND (production-cost.service) and the studio hand-offs with a studio change
// (studio-handoff.service): the Content Manager in charge sets the budget once, then corrects it with a reason.
import { id, notify, now, on, person, refuse, userById } from '../core.mjs';
import { DELIVERY_PROJECT, OPEN_CONTRACT, OPEN_PROJECT, assertStatus, costOf, handoffView, projectFor, studioLoginOf, touch } from '../production.mjs';

const ledger = (db, projectId) => ({
  ...costOf(db, projectId),
  entries: db.costEntries
    .filter((e) => e.projectId === projectId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((e) => ({ ...e, createdBy: person(userById(e.createdById)) })),
});
const thousands = (value) => Number.isInteger(value) && value % 1000 === 0;

on('GET', '/projects/:id/costs', ({ db, user, params }) => ledger(db, projectFor(db, params.id, user).id), ['ADMIN', 'CONTENT_MANAGER']);

on('POST', '/projects/:id/costs/entries', ({ db, user, params, body }) => {
  const project = projectFor(db, params.id, user, 'manager');
  assertStatus(project.status, [...OPEN_PROJECT, 'UNDER_REVISION'], 'change the production budget');
  const amountVnd = Number(body.amountVnd);
  if (!thousands(amountVnd)) throw refuse(400, 'The amount must be a whole number of thousands of VND');
  const { budgetVnd, committedVnd } = costOf(db, project.id);
  if (body.entryType === 'BUDGET') {
    if (budgetVnd > 0) throw refuse(409, 'The budget was already set; correct it instead');
    if (amountVnd <= 0) throw refuse(400, 'The budget must be above 0 VND');
  } else {
    if (!budgetVnd) throw refuse(409, 'Set the budget first');
    if (!String(body.reason ?? '').trim()) throw refuse(400, 'A correction needs a reason (BR-46)');
    if (budgetVnd + amountVnd < committedVnd) throw refuse(400, 'The budget cannot drop below what the studios hold');
  }
  db.costEntries.push({ id: id(), projectId: project.id, entryType: body.entryType, amountVnd, reason: body.reason ?? null, createdAt: now(), createdById: user.id, request: null });
  touch(project);
  return ledger(db, project.id);
}, ['CONTENT_MANAGER']);

// ---- Hand-offs and the studio change (BR-58, BR-59) ----
on('GET', '/projects/:id/handoffs', ({ db, user, params }) => {
  const project = projectFor(db, params.id, user);
  return db.handoffs.filter((h) => h.movieId === project.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((h) => handoffView(db, h));
}, ['ADMIN', 'CONTENT_MANAGER']);
on('GET', '/projects/:id/handoffs/:handoffId/brief', ({ res }) => {
  res.writeHead(200, { 'Content-Type': 'application/pdf' });
  res.end('%PDF-1.4\n%%EOF\n');
}, ['ADMIN', 'CONTENT_MANAGER']);

on('POST', '/projects/:id/studio-change', ({ db, user, params, body }) => {
  const project = projectFor(db, params.id, user, 'manager');
  assertStatus(project.status, DELIVERY_PROJECT, 'change the studio');
  const reason = String(body.reason ?? '').trim();
  if (reason.length < 5) throw refuse(400, 'Say why the studio changes (reason)');
  const email = String(body.studioEmail ?? '').trim().toLowerCase();
  let studio = body.studioId ? db.studios.find((s) => s.id === body.studioId) : db.studios.find((s) => s.email === email);
  if (!studio) {
    studio = { id: id(), name: body.studioName, email, contactName: null, phone: body.studioPhone || null, note: null, isActive: true, createdAt: now() };
    db.studios.push(studio);
  }
  if (studio.id === project.studioId) throw refuse(409, 'Pick another studio than the current one');
  const replaced = db.handoffs.filter((h) => h.movieId === project.id && h.milestoneStatus !== 'SUPERSEDED');
  const forfeitedVnd = Number(body.forfeitedVnd ?? 0);
  const offeredFeeVnd = Number(body.offeredFeeVnd);
  const maxVnd = costOf(db, project.id).remainingVnd + replaced.reduce((n, h) => n + h.offeredFeeVnd, 0) - forfeitedVnd;
  if (!(offeredFeeVnd > 0) || offeredFeeVnd > maxVnd) throw refuse(409, 'The fee is above the production budget left');
  for (const h of replaced) Object.assign(h, { milestoneStatus: 'SUPERSEDED', forfeitedVnd: Math.min(forfeitedVnd, h.offeredFeeVnd) });
  for (const c of db.contracts.filter((x) => x.projectId === project.id && OPEN_CONTRACT.includes(x.status))) c.status = 'SUPERSEDED';
  const handoff = {
    id: id(), movieId: project.id, studioId: studio.id, seasonId: null, offeredFeeVnd, forfeitedVnd: 0, changeReason: reason,
    briefFileKey: `briefs/${project.id}-${studio.id}.pdf`, milestoneStatus: 'BRIEF_SENT', statusNote: null, respondedAt: null, declineReason: null,
    createdAt: now(), createdById: user.id, emailMessage: { status: 'SENT', sentAt: now(), errorMessage: null }, materials: [], milestoneEvents: [],
  };
  db.handoffs.push(handoff);
  db.contracts.push({
    id: id(), projectId: project.id, studioId: studio.id, handoffId: handoff.id, round: 1, previousId: null, costVnd: null, ceilingVnd: offeredFeeVnd,
    proposedBy: null, status: 'SENT', terms: 'Hãng phim sản xuất đúng Kịch bản Final.', adminSignedAt: null, adminSignedById: null,
    studioSignedAt: null, createdAt: now(), createdById: user.id, documents: [],
  });
  project.studioId = studio.id;
  const login = studioLoginOf(db, studio.id);
  if (login) notify(login.id, `Bản yêu cầu và hợp đồng mẫu của phim "${project.title}" đang chờ Hãng phim.`, '/contracts');
  touch(project);
  return handoffView(db, handoff);
}, ['CONTENT_MANAGER']);
