// @vitest-environment node
import { createHash, randomBytes } from 'node:crypto';
import { beforeEach, afterEach, test, expect, vi } from 'vitest';
import { put, get, list, del } from '@vercel/blob';
import handler from '../../api/admin/feedback.js';

vi.mock('@vercel/blob', () => ({ get: vi.fn(), list: vi.fn(), put: vi.fn(), del: vi.fn() }));
const password = randomBytes(32).toString('hex');
const host = 'chat-astrology.vercel.app';
const files = new Map();
beforeEach(() => {
  vi.stubEnv('BLOB_READ_WRITE_TOKEN', 'test');
  vi.stubEnv('FEEDBACK_ADMIN_SHA256', createHash('sha256').update(password).digest('hex'));
  files.clear();
  put.mockImplementation(async (path, contents) => files.set(path, contents));
  del.mockImplementation(async path => files.delete(path));
  get.mockImplementation(async path => files.has(path) ? { stream: files.get(path) } : null);
  list.mockResolvedValue({ blobs: [] });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
  vi.resetAllMocks();
});
async function send(body, headers = {}, method = 'POST') {
  const res = {
    headers: {},
    setHeader(k, v) { this.headers[k] = v; },
    status(status) { this.statusCode = status; return this; },
    json(result) { this.body = result; return this; },
  };
  return handler({ method, headers: { host, origin: 'https://' + host, 'content-type': 'application/json', ...headers }, body }, res);
}
async function login() {
  const res = await send({ action: 'login', password });
  expect(res.statusCode).toBe(200);
  expect(res.headers['Set-Cookie']).toMatch(/^__Host-\w+=.+; Path=\/; Max-Age=3600; Secure; HttpOnly; SameSite=Strict$/);
  expect(res.headers['Set-Cookie']).not.toContain(password);
  return { cookie: res.headers['Set-Cookie'].split(';')[0] };
}
const read = { action: 'read' };
test('rejects anonymous, cross-origin, malformed and unconfigured requests before storage', async () => {
  for (const headers of [{origin:''}, {origin:'https://example.org'}, {host:'other.vercel.app'}, {'content-type':'text/plain'}])
    expect((await send({ action:'login', password }, headers)).statusCode).toBe(403);
  expect((await send(read, {}, 'GET')).statusCode).toBe(405);
  expect((await send(read)).statusCode).toBe(401);
  expect((await send({action:'login',password:'f'.repeat(64)})).statusCode).toBe(401);
  vi.stubEnv('FEEDBACK_ADMIN_SHA256','');
  expect((await send({action:'login', password})).statusCode).toBe(503);
  expect(get).not.toHaveBeenCalled();
  expect(list).not.toHaveBeenCalled();
  expect(put).not.toHaveBeenCalled();
});
test('only returns feedback fields, uses private reads, and forwards pagination', async () => {
  const headers = await login();
  const pathname = 'saju-feedback/test.json';
  files.set(pathname, JSON.stringify({rating:4, comment:'잘 봤어요', secret:'ignore'}));
  list.mockResolvedValue({ blobs:[{pathname, uploadedAt:new Date(1234)}, {pathname:pathname+'expired'}], cursor:'next' });
  const res = await send({...read, cursor:'first'}, headers);
  expect(list).toHaveBeenCalledWith({prefix:'saju-feedback/',limit:48,cursor:'first'});
  expect(get).toHaveBeenCalledWith(pathname,{access:'private',useCache:false});
  expect(res.headers['Cache-Control']).toContain('no-store');
  expect(res.body.rows).toEqual([{rating:4,comment:'잘 봤어요',timestamp:1234}]);
  expect(res.body.cursor).toBe('next');
  expect((await send({...read,cursor:{}}, headers)).statusCode).toBe(400);
});
test('logout invalidates even a retained cookie and refuses a changed cookie', async () => {
  const headers = await login();
  const changed = { cookie: headers.cookie.replace(/.$/, c => c === '0' ? '1' : '0') };
  expect((await send(read,changed)).statusCode).toBe(401);
  expect(get).not.toHaveBeenCalled();
  expect((await send({ action:'logout' },headers)).headers['Set-Cookie']).toContain('Max-Age=0');
  expect((await send(read, headers)).statusCode).toBe(401);
  expect(list).not.toHaveBeenCalled();
});
test('expires server-side, fails closed on errors and key rotation', async () => {
  vi.useFakeTimers();
  const headers = await login();
  get.mockRejectedValueOnce(Error('storage failure'));
  expect((await send(read,headers)).body).toEqual({code:'UNAVAILABLE'});
  vi.advanceTimersByTime(3600000);
  expect((await send(read, headers)).statusCode).toBe(401);
  vi.stubEnv('FEEDBACK_ADMIN_SHA256','e'.repeat(64));
  expect((await send(read, headers)).statusCode).toBe(401);
  expect(list).not.toHaveBeenCalled();
});
