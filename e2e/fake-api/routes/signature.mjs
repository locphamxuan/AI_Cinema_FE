// The signature image each account keeps in its profile (my-signature.service): signing a contract draws it in,
// so the signing routes carry no file since 04/12/2026.
import { now, on, refuse } from '../core.mjs';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');
const ROLES = ['ADMIN', 'CONTENT_MANAGER', 'STUDIO'];
const view = (db, user) => {
  const saved = (db.signatures ??= {})[user.id];
  return { hasSignature: Boolean(saved), updatedAt: saved?.updatedAt ?? null };
};

/** Throws the 400 of the API when the signer has no signature image in the profile. */
export function profileSignatureOf(db, user) {
  const saved = (db.signatures ??= {})[user.id];
  if (!saved) throw refuse(400, 'Upload your signature image in the profile before signing');
  return saved;
}

on('GET', '/me/signature', ({ db, user }) => view(db, user), ROLES);

on('POST', '/me/signature', ({ db, user, body }) => {
  const file = body.files?.find((f) => f.field === 'file');
  if (!file?.size || !['image/png', 'image/jpeg'].includes(file.contentType)) {
    throw refuse(400, 'Attach the signature image (PNG or JPEG) in the "file" field');
  }
  (db.signatures ??= {})[user.id] = { updatedAt: now(), contentType: file.contentType };
  return view(db, user);
}, ROLES);

on('DELETE', '/me/signature', ({ db, user }) => {
  delete (db.signatures ??= {})[user.id];
}, ROLES);

on('GET', '/me/signature/content', ({ db, user, res }) => {
  profileSignatureOf(db, user);
  res.writeHead(200, { 'Content-Type': 'image/png' });
  res.end(PNG);
}, ROLES);
