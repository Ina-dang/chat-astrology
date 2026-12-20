// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { head, put } from '@vercel/blob';
import { withFeedback } from '../../api/_readingFeedback.js';
import handler from '../../api/saju/feedback.js';
import { summarize } from '../../scripts/feedback.mjs';

vi.mock('@vercel/blob', () => ({ put: vi.fn(), head: vi.fn() }));
const example = {
  data: { quality: { characters: 4210 }, overview: '비공개 원문', personal: '개인 사정' },
};
const issue = () => withFeedback(example, 'warm').data.feedbackTicket;

test('groups feedback by engine version and voice and never prints text in the aggregate', () => {
  const sample = { version:'120', tone:'warm', characters:4100, reasons:['short','terms'], rating:2, comment:'의견 원문' };
  const summary = summarize([sample,{ ...sample, rating:4, characters:4300, reasons:[] },{ ...sample, tone:'direct' }]);
  expect(summary.groups).toHaveLength(2);
  expect(summary.groups[0]).toMatchObject({ 응답:2, 평균글자수:4200, 보통:1, '아주 만족':1 });
  expect(summary.reasons).toEqual({ '너무 짧음':2, '어려운 용어':2 });
  expect(JSON.stringify(summary)).not.toContain('의견 원문');
});
async function send(body, method = 'POST', type = 'application/json') {
  const res = {
    setHeader() {},
    status(code) { this.code = code; return this; },
    json(value) { return [this.code, value.code]; },
  };
  return handler({ method, headers: { 'content-type': type }, body }, res);
}
beforeEach(() => vi.stubEnv('BLOB_READ_WRITE_TOKEN', 'test-store-only'));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
  vi.resetAllMocks();
});

test('issues independent tickets for shared cached data and stores only feedback privately', async () => {
  const ticket = issue();
  expect(issue()).not.toBe(ticket);
  expect(example.data).not.toHaveProperty('feedbackTicket');
  const claims = JSON.parse(Buffer.from(ticket.split('.')[0], 'base64url').toString());
  expect(Object.keys(claims).sort()).toEqual(['characters','id','issued','tone','version']);
  expect(await send({ ticket, rating: 3, reasons: ['short','terms'], comment: '  쉽게 설명해 주세요.  ' })).toEqual([200,'OK']);
  const [path, body, options] = put.mock.calls[0];
  expect(path).toBe('saju-feedback/' + claims.id + '.json');
  expect(options).toMatchObject({ access:'private', addRandomSuffix:false, allowOverwrite:false, ttlDays:90 });
  expect(JSON.parse(body)).toEqual({ day:expect.any(String), version:'120', tone:'warm', characters:4210,
    rating:3, reasons:['short','terms'], comment:'쉽게 설명해 주세요.' });
  expect(body).not.toMatch(/개인 사정|비공개 원문|test-store-only/);
});

test('accepts rating alone, blocks reads, invalid input, extra metadata and tampered or expired tickets', async () => {
  vi.useFakeTimers();
  const ticket = issue();
  const valid = { ticket, rating:4 };
  expect(await send(valid)).toEqual([200,'OK']);
  expect(await send(valid, 'GET')).toEqual([405,'METHOD']);
  expect(await send(valid, 'POST', 'text/plain')).toEqual([415,'FORMAT']);
  for (const bad of [{rating:5},{rating:0},{ticket:'X'+ticket},{birth:'private'},{context:{}},{reasons:['bad']},
    {reasons:['short','short']},{comment:'가'.repeat(301)},{tone:'roast'},{comment:['data']}])
    expect(await send({...valid,...bad})).toEqual([400,'INVALID']);
  for (const comment of ['010-1234-0000','a@b.test','1990년 1월 2일', '1999.03.20', 'https://example.org'])
    expect(await send({...valid,comment})).toEqual([400,'PRIVATE_TEXT']);
  vi.advanceTimersByTime(86400001);
  expect(await send(valid)).toEqual([400,'INVALID']);
  expect(put).toHaveBeenCalledTimes(1);
});

test('never acknowledges an unconfirmed save or offers a ticket without storage', async () => {
  const valid = {ticket:issue(), rating:2};
  put.mockRejectedValue(new Error('store unavailable'));
  head.mockRejectedValueOnce(new Error('missing')).mockImplementation(async pathname => ({pathname}));
  expect(await send(valid)).toEqual([503,'UNAVAILABLE']);
  expect(await send(valid)).toEqual([200,'OK']);
  vi.stubEnv('BLOB_READ_WRITE_TOKEN','');
  expect(withFeedback(example,'direct')).toBe(example);
  expect(await send(valid)).toEqual([503,'UNAVAILABLE']);
});
