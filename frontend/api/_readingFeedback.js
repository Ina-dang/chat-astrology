import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

export const readingVersion = '120';
const validFor = 24 * 60 * 60 * 1000;

function sign(payload) {
  return createHmac('sha256', process.env.BLOB_READ_WRITE_TOKEN)
    .update('saju-feedback-v1:' + payload).digest('base64url');
}

// Issued after the cache lookup. Two readers with the same chart must never
// share a response id. The ticket contains no chart, user or network identifiers.
export function withFeedback(response, tone) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return response;
  const claims = {
    id: randomUUID(), issued: Date.now(), version: readingVersion, tone,
    characters: response.data.quality.characters,
  };
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  return { ...response, data: { ...response.data, feedbackTicket: payload + '.' + sign(payload) } };
}

const options = new Set(['generic', 'mismatch', 'terms', 'boring', 'long', 'short', 'tone', 'incorrect']);

export function readFeedback(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).some(k => !['ticket', 'rating', 'reasons', 'comment'].includes(k))) return;
  const { ticket, rating, reasons = [], comment = '' } = body;
  if (typeof ticket !== 'string' || !/^[\w-]{1,450}\.[\w-]{43}$/.test(ticket) ||
      !Number.isInteger(rating) || rating < 1 || rating > 4 ||
      !Array.isArray(reasons) || reasons.length > options.size || reasons.some(r => !options.has(r)) ||
      new Set(reasons).size !== reasons.length || typeof comment !== 'string' || comment.length > 300) return;
  const [payload, signature] = ticket.split('.');
  if (!timingSafeEqual(Buffer.from(sign(payload)), Buffer.from(signature))) return;
  const { id, issued, version, tone, characters } = JSON.parse(Buffer.from(payload, 'base64url').toString());
  if (Date.now() - issued > validFor || issued > Date.now() + 60000) return;
  const note = comment.normalize('NFKC').trim();
  if (note.length > 300 || /[\u0000-\u0008\u000b-\u001f\u007f]|@|https?:\/\/|(?:\d[\s()./-]*){7}|(?:19|20)\d{2}\s*년\s*\d{1,2}\s*월|\d{1,2}\s*월\s*\d{1,2}\s*일/.test(note))
    return { privateText: true };
  return {
    path: 'saju-feedback/' + id + '.json',
    record: { version, tone, characters, rating, reasons, comment: note, day: new Date().toISOString().slice(0,10) },
  };
}
