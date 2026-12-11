// Contract rounds of a project (contract.service, contract-studio.service): the Content Manager in charge signs or
// counters here as Party A, the studio proposes, signs or counters on Studio Web (/studio-portal). A round with both
// signatures hands the project off; the Admins hear of every signed contract as oversight.
import { id, notify, now, on, refuse } from '../core.mjs';
import { adminIds, contractView, findProject, projectFor, touch } from '../production.mjs';
import { sendTemplate } from './script.mjs';
import { platformSignatureOf, profileSignatureOf } from './signature.mjs';

const NEGOTIATING = ['DRAFT', 'IN_PRODUCTION', 'UNDER_REVISION'];
const PDF = '%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n';

function contractFor(db, contractId, studioId, user, need) {
  const contract = db.contracts.find((c) => c.id === contractId && (!studioId || c.studioId === studioId));
  if (!contract) throw refuse(404, 'Contract not found');
  const project = user ? projectFor(db, contract.projectId, user, need) : findProject(db, contract.projectId);
  if (!NEGOTIATING.includes(project.status)) throw refuse(409, `The project is ${project.status}; its contract can no longer be answered`);
  return { contract, project };
}

function expect(contract, allowed, action) {
  if (!allowed.includes(contract.status)) {
    throw refuse(409, `Cannot ${action} a contract that is ${contract.status} (expected ${allowed.join(' or ')})`);
  }
}

function wholeCost(value) {
  const cost = Number(value);
  if (!Number.isInteger(cost) || cost <= 0 || cost % 1000 !== 0) throw refuse(400, 'The cost must be a whole number of thousands of VND');
  return cost;
}

/** The revenue shares a template prints and the ceilings an offer may not pass (BE platform settings, 11/12/2026). */
export const SHARE_LIMITS = { defaults: { svodSharePercent: 20, tvodSharePercent: 20 }, max: { svodSharePercent: 50, tvodSharePercent: 50 } };

function share(value, fallback, max) {
  const n = value === undefined ? fallback : Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 100) throw refuse(400, 'A revenue share is a whole percent from 0 to 100');
  if (n > max) throw refuse(400, 'The studio share is above the ceiling');
  return n;
}

/** The cost and shares of an offer; the same offer as the round is answered by signing it instead (BE assertNewOffer). */
function newOffer(body, contract) {
  const offer = {
    costVnd: wholeCost(body.costVnd),
    svodSharePercent: share(body.svodSharePercent, SHARE_LIMITS.defaults.svodSharePercent, SHARE_LIMITS.max.svodSharePercent),
    tvodSharePercent: share(body.tvodSharePercent, SHARE_LIMITS.defaults.tvodSharePercent, SHARE_LIMITS.max.tvodSharePercent),
  };
  const svod = contract.svodSharePercent ?? SHARE_LIMITS.defaults.svodSharePercent;
  const tvod = contract.tvodSharePercent ?? SHARE_LIMITS.defaults.tvodSharePercent;
  if (offer.costVnd === contract.costVnd && offer.svodSharePercent === svod && offer.tvodSharePercent === tvod) {
    throw refuse(400, 'The offer is the same as this round; sign the round instead');
  }
  return offer;
}

const sign = (contract, side) => {
  contract.documents = contract.documents.filter((d) => d.side !== side);
  contract.documents.push({ id: id(), side, fileName: `hop-dong-${side.toLowerCase()}.pdf`, sizeBytes: PDF.length, checksum: 'x', uploadedAt: now() });
};

function nextRound(db, contract, fields) {
  contract.status = 'SUPERSEDED';
  const next = { ...contract, id: id(), round: contract.round + 1, previousId: contract.id, createdAt: now(), documents: [], adminSignedAt: null, adminSignedById: null, studioSignedAt: null, ...fields };
  db.contracts.push(next);
  return next;
}

/** Both signatures: the project goes into production and its studio gets the hand-off (contract-completion.service). */
function complete(db, contract, project) {
  contract.status = 'SIGNED';
  sign(contract, 'FINAL');
  const waiting = contract.handoffId && db.handoffs.find((h) => h.id === contract.handoffId);
  if (waiting) Object.assign(waiting, { milestoneStatus: 'IN_PROGRESS', offeredFeeVnd: contract.costVnd });
  else {
    const handoff = {
      id: id(), movieId: project.id, studioId: contract.studioId, seasonId: null, offeredFeeVnd: contract.costVnd, forfeitedVnd: 0,
      changeReason: null, briefFileKey: `briefs/${contract.id}.pdf`, milestoneStatus: 'IN_PROGRESS', statusNote: null, respondedAt: null,
      createdAt: now(), createdById: contract.createdById, emailMessage: { status: 'SENT', sentAt: now(), errorMessage: null },
      materials: [], milestoneEvents: [],
    };
    db.handoffs.push(handoff);
    contract.handoffId = handoff.id;
  }
  if (project.status === 'DRAFT') {
    project.status = 'IN_PRODUCTION';
    project.handedOffAt = now();
    for (const e of db.episodes.filter((x) => x.movieId === project.id && x.status === 'DRAFT')) e.status = 'AWAITING_MEDIA';
  }
  for (const who of [project.managerId, ...adminIds()]) notify(who, `Hợp đồng phim "${project.title}" đã ký đủ hai bên; Hãng phim bắt đầu sản xuất.`, `/projects/${project.id}`, 'CONTRACT_UPDATED');
  touch(project);
}

const PROJECT_ROLES = ['ADMIN', 'CONTENT_MANAGER'];
on('GET', '/projects/:id/contracts', ({ db, user, params }) => {
  const project = projectFor(db, params.id, user);
  return db.contracts.filter((c) => c.projectId === project.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.round - b.round).map((c) => contractView(db, c));
}, PROJECT_ROLES);

on('POST', '/projects/:id/contracts', ({ db, user, params, body }) => {
  const project = projectFor(db, params.id, user, 'manager');
  if (!project.studioId) throw refuse(409, 'Pick the studio of the project before sending its contract');
  if (project.status !== 'DRAFT') throw refuse(409, `A contract is only sent while the project is DRAFT, not ${project.status}`);
  return contractView(db, sendTemplate(db, project, user, body.terms));
}, ['CONTENT_MANAGER']);

on('POST', '/contracts/:id/sign', ({ db, user, params }) => {
  const { contract, project } = contractFor(db, params.id, null, user, 'manager');
  expect(contract, ['STUDIO_SIGNED'], 'sign');
  platformSignatureOf(db);
  Object.assign(contract, { adminSignedAt: now(), adminSignedById: user.id });
  sign(contract, 'ADMIN');
  complete(db, contract, project);
  return contractView(db, contract);
}, ['CONTENT_MANAGER']);

on('POST', '/contracts/:id/counter', ({ db, user, params, body }) => {
  const { contract } = contractFor(db, params.id, null, user, 'manager');
  expect(contract, ['STUDIO_SIGNED'], 'counter');
  // Owner, 05/12/2026 (BE studioNamedPrice): another offer only answers an offer the studio named itself.
  const legacy = contract.svodSharePercent == null && contract.round === 1 && contract.costVnd === contract.ceilingVnd;
  const named = contract.proposedBy === 'STUDIO' && !legacy;
  if (!named) throw refuse(409, 'Another price is proposed only after the studio proposed one of its own');
  const offer = newOffer(body, contract);
  platformSignatureOf(db);
  const next = nextRound(db, contract, { ...offer, proposedBy: 'ADMIN', status: 'ADMIN_COUNTERED', adminSignedAt: now(), adminSignedById: user.id });
  sign(next, 'ADMIN');
  return contractView(db, next);
}, ['CONTENT_MANAGER']);

on('GET', '/contracts/share-limits', () => SHARE_LIMITS, ['CONTENT_MANAGER']);
on('GET', '/studio-portal/contracts/share-limits', () => SHARE_LIMITS, ['STUDIO']);

on('GET', '/contracts/:id/documents', ({ db, user, params }) => contractFor(db, params.id, null, user, 'read').contract.documents, ['ADMIN', 'CONTENT_MANAGER']);

const servePdf = ({ res }) => {
  res.writeHead(200, { 'Content-Type': 'application/pdf' });
  res.end(PDF);
};
on('GET', '/contracts/:id/template', servePdf, ['ADMIN', 'CONTENT_MANAGER']);
on('GET', '/contracts/:id/documents/:side/content', servePdf, ['ADMIN', 'CONTENT_MANAGER']);

// ---- Studio Web (/studio-portal): the studio answers its own rounds ----
const studioOf = (db, user) => db.studios.find((s) => s.email === user.email);
/** The Content Manager in charge answers the studio's round. */
function tellManager(project, message) {
  notify(project.managerId, message, `/projects/${project.id}?tab=contract`, 'CONTRACT_UPDATED');
  touch(project);
}

on('POST', '/studio-portal/contracts/:id/propose', ({ db, user, params, body }) => {
  const { contract, project } = contractFor(db, params.id, studioOf(db, user)?.id);
  expect(contract, ['SENT'], 'sign');
  profileSignatureOf(db, user);
  const costVnd = body.costVnd ? wholeCost(body.costVnd) : contract.ceilingVnd;
  if (!(costVnd > 0) || costVnd > contract.ceilingVnd) {
    throw refuse(409, 'The cost is above the production budget left');
  }
  const { defaults, max } = SHARE_LIMITS;
  const svodSharePercent = share(body.svodSharePercent, defaults.svodSharePercent, max.svodSharePercent);
  const tvodSharePercent = share(body.tvodSharePercent, defaults.tvodSharePercent, max.tvodSharePercent);
  // Signing the template as printed (budget and default shares) keeps it AI Cinema's offer (05/12/2026).
  const asPrinted = costVnd === contract.ceilingVnd && svodSharePercent === defaults.svodSharePercent && tvodSharePercent === defaults.tvodSharePercent;
  const proposedBy = asPrinted ? 'ADMIN' : 'STUDIO';
  Object.assign(contract, { costVnd, svodSharePercent, tvodSharePercent, proposedBy, studioSignedAt: now(), status: 'STUDIO_SIGNED' });
  sign(contract, 'STUDIO');
  tellManager(project, `Hãng phim ${proposedBy === 'STUDIO' ? `đề xuất giá ${costVnd} ₫ và ` : ''}đã ký hợp đồng, chờ Quản lý nội dung.`);
  return contractView(db, contract);
}, ['STUDIO']);

on('POST', '/studio-portal/contracts/:id/sign', ({ db, user, params }) => {
  const { contract, project } = contractFor(db, params.id, studioOf(db, user)?.id);
  expect(contract, ['ADMIN_COUNTERED'], 'sign');
  profileSignatureOf(db, user);
  contract.studioSignedAt = now();
  sign(contract, 'STUDIO');
  complete(db, contract, project);
  return contractView(db, contract);
}, ['STUDIO']);

on('POST', '/studio-portal/contracts/:id/counter', ({ db, user, params, body }) => {
  const { contract, project } = contractFor(db, params.id, studioOf(db, user)?.id);
  expect(contract, ['ADMIN_COUNTERED'], 'answer with another price');
  const offer = newOffer(body, contract);
  profileSignatureOf(db, user);
  const next = nextRound(db, contract, { ...offer, proposedBy: 'STUDIO', status: 'STUDIO_SIGNED', studioSignedAt: now() });
  sign(next, 'STUDIO');
  tellManager(project, `Hãng phim đề xuất giá ${offer.costVnd} ₫, chờ Quản lý nội dung.`);
  return contractView(db, next);
}, ['STUDIO']);

