import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { list, get, put, del } from '@vercel/blob';

const origin = 'https://chat-astrology.vercel.app';
const cookie = '__Host-nadapseoAdmin';
const lifetime = 3600;
const prefix = 'saju-feedback/';
const digest = value => createHash('sha256').update(value).digest('hex');
const signed = (key, id) => createHmac('sha256', key).update('feedback-login:' + id).digest('hex');
const matches = (a, b) => timingSafeEqual(Buffer.from(a), Buffer.from(b));
const sessionPath = id => 'admin-sessions/' + digest(id) + '.json';

function setCookie(res, value, seconds) {
  res.setHeader('Set-Cookie', cookie + '=' + value + '; Path=/; Max-Age=' + seconds +
    '; Secure; HttpOnly; SameSite=Strict');
}

function sessionId(header, key) {
  const value = header?.split(/;\s*/).find(v => v.startsWith(cookie + '='))?.slice(cookie.length + 1);
  if (!value || !/^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(value)) return;
  const [id, mac] = value.split('.');
  if (matches(signed(key, id), mac)) return id;
}

async function readJson(pathname) {
  const file = await get(pathname, { access: 'private', useCache: false });
  return file ? new Response(file.stream).json() : null;
}

// Limit concurrent reads and return only displayed fields, never Blob URLs or session records.
async function readPage(cursor) {
  const page = await list({ prefix, limit: 48, cursor });
  const rows = [];
  for (let i = 0; i < page.blobs.length; i += 8) {
    const batch = await Promise.all(page.blobs.slice(i, i + 8).map(async ({ pathname, uploadedAt }) => {
      if (!pathname.startsWith(prefix)) throw Error('Unexpected path');
      const entry = await readJson(pathname);
      if (!entry) return null; // Expired between listing and reading.
      const { tone, version, characters, rating, reasons, comment } = entry;
      return { tone, version, characters, rating, reasons, comment, timestamp: new Date(uploadedAt).getTime() };
    }));
    rows.push(...batch.filter(Boolean));
  }
  return { rows, cursor: page.cursor || null };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const fail = (status, code) => res.status(status).json({ code });
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return fail(405, 'METHOD');
  }
  if (req.headers.origin !== origin || req.headers.host !== new URL(origin).host ||
      !/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) return fail(403, 'DENIED');
  const key = process.env.FEEDBACK_ADMIN_SHA256?.trim();
  if (!key || !/^[a-f0-9]{64}$/.test(key) || !process.env.BLOB_READ_WRITE_TOKEN)
    return fail(503, 'UNAVAILABLE');
  const { action, password, cursor } = req.body ?? {};
  try {
    const id = sessionId(req.headers.cookie, key);
    if (action === 'login') {
      // The enrolled key is 32 random bytes, never a user-chosen password.
      if (typeof password !== 'string' || !/^[a-f0-9]{64}$/.test(password) ||
          !matches(digest(password), key)) return fail(401, 'DENIED');
      const nonce = randomBytes(32).toString('hex');
      const expires = Date.now() + lifetime * 1000;
      await put(sessionPath(nonce), JSON.stringify({ expires }), {
        access: 'private', allowOverwrite: false, addRandomSuffix: false, ttlDays: 1,
        contentType: 'application/json',
      });
      setCookie(res, nonce + '.' + signed(key, nonce), lifetime);
      return res.status(200).json({ expires });
    }
    if (action === 'logout') {
      if (id) await del(sessionPath(id));
      setCookie(res, '', 0);
      return res.status(200).json({ code: 'OK' });
    }
    if (action !== 'read' || (cursor !== undefined &&
        (typeof cursor !== 'string' || cursor.length > 2048))) return fail(400, 'INVALID');
    const session = id && await readJson(sessionPath(id));
    if (!Number.isSafeInteger(session?.expires) || session.expires <= Date.now())
      return fail(401, 'DENIED');
    const data = await readPage(cursor);
    if (session.expires <= Date.now()) return fail(401, 'DENIED');
    return res.status(200).json({ ...data, expires: session.expires });
  } catch {
    return fail(503, 'UNAVAILABLE');
  }
}
