import { put, head } from '@vercel/blob';
import { readFeedback } from '../_readingFeedback.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ code: 'METHOD' });
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) return res.status(503).json({ code: 'UNAVAILABLE' });
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? ''))
    return res.status(415).json({ code: 'FORMAT' });
  const entry = readFeedback(req.body);
  if (!entry) return res.status(400).json({ code: 'INVALID' });
  if (entry.privateText) return res.status(400).json({ code: 'PRIVATE_TEXT' });
  try {
    await put(entry.path, JSON.stringify(entry.record), {
      access: 'private', contentType: 'application/json', addRandomSuffix: false,
      allowOverwrite: false, ttlDays: 90,
    });
  } catch {
    // A lost response may cause the same ticket to be submitted twice.
    // Acknowledge a replay only after confirming the original private write.
    const previous = await head(entry.path).catch(() => null);
    if (previous?.pathname !== entry.path) return res.status(503).json({ code: 'UNAVAILABLE' });
  }
  return res.status(200).json({ code: 'OK' });
}
