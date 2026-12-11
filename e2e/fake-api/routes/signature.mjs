// The signature image each studio account keeps in the profile (my-signature.service): signing a contract draws it
// in, so the signing routes carry no file since 04/12/2026. AI Cinema's side carries the platform's image, kept by
// the Admin on the contract tab of the settings since 11/12/2026 (platform-signature.service).
import { now, on, refuse } from '../core.mjs';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');
const PLATFORM = '/admin/platform-settings/contract-signature';
const viewOf = (saved) => ({ hasSignature: Boolean(saved), updatedAt: saved?.updatedAt ?? null });
const view = (db, user) => viewOf((db.signatures ??= {})[user.id]);

/** AI Cinema's image for a Content Manager's signing: the one in the platform settings (PlatformSignatureService.forSigning). */
export function platformSignatureOf(db) {
  if (!db.platformSignature) {
    throw refuse(400, 'The Admin has not uploaded the AI Cinema signature image in the platform settings yet', { reason: 'PLATFORM_SIGNATURE_MISSING' });
  }
  return db.platformSignature;
}

/** The image of a multipart upload, refused like the API when it is not a PNG/JPEG. */
function imageOf(body) {
  const file = body.files?.find((f) => f.field === 'file');
  if (!file?.size || !['image/png', 'image/jpeg'].includes(file.contentType)) {
    throw refuse(400, 'Attach the signature image (PNG or JPEG) in the "file" field');
  }
  return { updatedAt: now(), contentType: file.contentType };
}

const sendPng = (res) => {
  res.writeHead(200, { 'Content-Type': 'image/png' });
  res.end(PNG);
};

/** Throws the 400 of the API when the studio signer has no signature image in the profile. */
export function profileSignatureOf(db, user) {
  const saved = (db.signatures ??= {})[user.id];
  if (!saved) throw refuse(400, 'Upload your signature image in the profile before signing');
  return saved;
}

on('GET', '/me/signature', ({ db, user }) => view(db, user), ['STUDIO']);

on('POST', '/me/signature', ({ db, user, body }) => {
  (db.signatures ??= {})[user.id] = imageOf(body);
  return view(db, user);
}, ['STUDIO']);

on('DELETE', '/me/signature', ({ db, user }) => {
  delete (db.signatures ??= {})[user.id];
}, ['STUDIO']);

on('GET', '/me/signature/content', ({ db, user, res }) => {
  profileSignatureOf(db, user);
  sendPng(res);
}, ['STUDIO']);

on('GET', PLATFORM, ({ db }) => viewOf(db.platformSignature), ['ADMIN']);

on('POST', PLATFORM, ({ db, body }) => {
  db.platformSignature = imageOf(body);
  return viewOf(db.platformSignature);
}, ['ADMIN']);

on('DELETE', PLATFORM, ({ db }) => {
  delete db.platformSignature;
}, ['ADMIN']);

on('GET', `${PLATFORM}/content`, ({ db, res }) => {
  platformSignatureOf(db);
  sendPng(res);
}, ['ADMIN']);
