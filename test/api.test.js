process.env.DB_FILE = ':memory:';
process.env.ALLOW_DEV_LOGIN = '1';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../libs/app.js';
import { closeDb } from '../libs/db.js';

const server = createApp().listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
after(() => { server.close(); closeDb(); });
const call = async (p, method = 'GET', body, token) => {
  const r = await fetch(base + p, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json() };
};

test('auth + progress merge + ratings + comments', async () => {
  assert.equal((await call('/api/progress')).status, 401);
  const { json: a } = await call('/api/auth/dev', 'POST', { name: 'ann' });
  assert.ok(a.token);
  assert.equal((await call('/api/auth/me', 'GET', null, a.token)).json.user.name, 'ann');

  await call('/api/progress', 'PUT', { progress: { 'ode-to-joy': { best: 500, stars: 3, acc: 0.8, plays: 2, lastAt: 1 } } }, a.token);
  await call('/api/progress', 'PUT', { progress: { 'ode-to-joy': { best: 300, stars: 5, acc: 0.5, plays: 1, lastAt: 2 } } }, a.token);
  const p = (await call('/api/progress', 'GET', null, a.token)).json.progress['ode-to-joy'];
  assert.deepEqual([p.best, p.stars, p.plays], [500, 5, 2]); // max-merge

  const { json: b } = await call('/api/auth/dev', 'POST', { name: 'bob' });
  await call('/api/ratings/ode-to-joy', 'PUT', { stars: 5 }, a.token);
  await call('/api/ratings/ode-to-joy', 'PUT', { stars: 3 }, b.token);
  assert.deepEqual((await call('/api/ratings')).json.ratings['ode-to-joy'], { avg: 4, n: 2 });

  await call('/api/comments/ode-to-joy', 'POST', { text: '<b>Nice</b>' }, a.token);
  const cs = (await call('/api/comments/ode-to-joy')).json.comments;
  assert.equal(cs.length, 1); assert.equal(cs[0].name, 'ann'); // stored raw; UI must escape
  assert.equal((await call('/api/comments/bad id!', 'POST', { text: 'x' }, a.token)).status, 400);
  assert.equal((await call('/api/auth/google', 'POST', { credential: 'x' })).status, 400); // not configured
});

test('community publish validates, owns and indexes sheets', async () => {
  const { json: a } = await call('/api/auth/dev', 'POST', { name: 'cara' });
  const { json: b } = await call('/api/auth/dev', 'POST', { name: 'dan' });
  const lesson = { title: 'My Tune', composer: 'Cara', level: 'beginner', genre: 'folk', bpm: 90, license: 'CC0', timeSig: [4, 4], tracks: [{ hand: 'R', notes: [{ t: 0, d: 1, midi: 60, lyric: 'la' }, { t: 1, d: 1, midi: 62 }] }] };
  assert.equal((await call('/api/community/sheets', 'POST', { lesson })).status, 401);
  assert.equal((await call('/api/community/sheets', 'POST', { lesson: { ...lesson, license: 'All rights reserved' } }, a.token)).status, 400);
  assert.equal((await call('/api/community/sheets', 'POST', { lesson: { ...lesson, tracks: [{ hand: 'R', notes: [{ t: 0, d: 1, midi: 5 }] }] } }, a.token)).status, 400);
  const { json: ok } = await call('/api/community/sheets', 'POST', { lesson }, a.token);
  assert.match(ok.id, /^c-\d+-[a-f0-9]{8}$/);
  const idx = await (await fetch(`${base}/sheets/index.json`)).json();
  const item = idx.items.find((s) => s.id === ok.id);
  assert.equal(item.creator, 'cara'); assert.equal(item.noteCount, 2);
  assert.equal((await call('/api/community/sheets', 'POST', { lesson: { ...lesson, communityId: ok.id } }, b.token)).status, 403); // not owner
  assert.equal((await call(`/api/community/sheets/${ok.id}`, 'DELETE', null, b.token)).status, 403);
  assert.equal((await call(`/api/community/sheets/${ok.id}`, 'DELETE', null, a.token)).status, 200);
});
