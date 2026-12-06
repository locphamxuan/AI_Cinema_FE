// The signature image the Admin and each studio account keep in the profile (my-signature.service): signing a
// contract draws it in, so the signing routes carry no file since 04/12/2026. Since 06/12/2026 the Content Manager
// keeps none: AI Cinema's side carries the image an active Admin uploaded last.
import { now, on, refuse } from '../core.mjs';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');
const ROLES = ['ADMIN', 'STUDIO'];
const view = (db, user) => {
  const saved = (db.signatures ??= {})[user.id];
  return { hasSignature: Boolean(saved), updatedAt: saved?.updatedAt ?? null };
};

/** AI Cinema's image for a Content Manager's signing: the latest an active Admin uploaded (forPlatformSigning). */
export function platformSignatureOf(db) {
  const saved = db.users
    .filter((u) => u.role === 'ADMIN' && u.isActive !== false)
    .map((u) => (db.signatures ??= {})[u.id])
    .filter(Boolean)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  if (!saved) throw refuse(400, 'The Admin has not uploaded the AI Cinema signature image yet', { reason: 'PLATFORM_SIGNATURE_MISSING' });
  return saved;
}

/** Throws the 400 of the API when the studio signer has no signature image in the profile. */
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
