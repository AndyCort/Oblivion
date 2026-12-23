import test from 'node:test';
import assert from 'node:assert/strict';
import { typescriptUrl, moduleUrl } from './load-typescript.mjs';

const validationUrl = await typescriptUrl('../workers/content/src/validation.ts');
const { validatePublish } = await import(validationUrl);
const momentsUrl = await typescriptUrl('../workers/content/src/moments.ts', { './validation': validationUrl });
const { rowToMoment } = await import(momentsUrl);
const { default: worker } = await import(await typescriptUrl('../workers/content/src/index.ts', {
  './validation': validationUrl,
  './moments': momentsUrl,
  'cloudflare:workers': moduleUrl('export const cache = { purge: async () => ({ success: true }) };'),
}));

for (const body of [null, [], {}, { articles: [null] }, { articles: [{ id: '' }] },
  { articles: [{ id: 'a' }, { id: 'a' }] }, { articles: [{ id: 'a' }], activeIds: [] }]) {
  test(`invalid structured publication is rejected: ${JSON.stringify(body)}`, async () => {
    assert.equal(validatePublish(body), false);
    const response = await worker.fetch(new Request('https://example.test/api/publish', {
      method: 'POST', headers: { 'x-publish-secret': 'test' }, body: JSON.stringify(body),
    }), { PUBLISH_SECRET: 'test', DB: { prepare() { assert.fail('Invalid data must never reach the database'); } } });
    assert.equal(response.status, 400);
  });
}

test('publication accepts valid structured payloads', () => {
  assert.equal(validatePublish({ articles: [{ id: 'a' }], activeIds: ['a', 'b'] }), true);
});

test('removed raw publication endpoint returns 404', async () => {
  const response = await worker.fetch(new Request('https://example.test/api/publish-raw', {
    method: 'POST', headers: { 'x-publish-secret': 'test' }, body: '{"files":[]}',
  }), { PUBLISH_SECRET: 'test' });
  assert.equal(response.status, 404);
});

test('publication still requires authorization', async () => {
  const response = await worker.fetch(new Request('https://example.test/api/publish', {
    method: 'POST', body: '{"articles":[]}',
  }), { PUBLISH_SECRET: 'test' });
  assert.equal(response.status, 403);
  const wrongSecret = await worker.fetch(new Request('https://example.test/api/publish', {
    method: 'POST', headers: { 'x-publish-secret': 'wrong' }, body: '{"articles":[]}',
  }), { PUBLISH_SECRET: 'test' });
  assert.equal(wrongSecret.status, 403);
});

test('malformed percent encoding in article id returns 400 instead of 500', async () => {
  const response = await worker.fetch(new Request('https://example.test/api/articles/%E0%A4%A'), {
    DB: { prepare() { assert.fail('Malformed id must not reach the database'); } },
  });
  assert.equal(response.status, 400);
});

const clientMock = moduleUrl(`
  export const CONTENT_API_BASE = 'https://example.test';
  export async function fetchContentJson(path, signal) {
    if (signal?.aborted) throw new Error('aborted');
    if (path === '/api/articles') return { articles: [] };
    const id = decodeURIComponent(path.replace('/api/articles/', ''));
    return { id, title: id, date: '' };
  }
`);
const articles = await import(await typescriptUrl('../src/api/articles.ts', {
  './client': clientMock,
  'github-slugger': import.meta.resolve('github-slugger'),
}));

test('empty remote article lists stay empty', async () => {
  assert.deepEqual(await articles.fetchArticles(), []);
});
test('article IDs with percent characters are not decoded twice', async () => {
  assert.equal((await articles.fetchArticle('100%')).id, '100%');
  assert.equal((await articles.fetchArticle('%2F')).id, '%2F');
});
test('cancelled article requests do not fall back to mock articles', async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(articles.fetchArticles(controller.signal), /aborted/);
});

test('blocked browser storage retains preferences in memory', async () => {
  const { readStorage, writeStorage } = await import(await typescriptUrl('../src/utils/storage.ts'));
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('Blocked'); } });
  try {
    assert.equal(readStorage('theme'), null);
    writeStorage('theme', 'dark');
    assert.equal(readStorage('theme'), 'dark');
    writeStorage('theme', 'light');
    assert.equal(readStorage('theme'), 'light');
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
});

test('public article responses never expose internal source paths', async () => {
  const response = await worker.fetch(new Request('https://example.test/api/articles'), {
    DB: { prepare() { return { async all() { return { results: [{ id: 'a', source_path: 'private/note.md', title: '{"zh":"标题"}', pinned: 1 }] }; } }; } },
  });
  const { articles } = await response.json();
  assert.equal(articles[0].source_path, undefined);
  assert.deepEqual(articles[0].title, { zh: '标题' });
  assert.equal(articles[0].pinned, true);
});


test('D1 moments normalize timestamps, media, music and tags without exposing internal columns', () => {
  const time = Date.UTC(2026, 9, 17, 0, 30);
  const moment = rowToMoment({
    time, content: '第一行\n第二行', location: 'Elysium',
    tags: '["日常", null, 2]',
    media: JSON.stringify([
      { type: 'img', url: 'https://example.com/photo.jpg' },
      { type: 'vid', url: 'https://example.com/video.mp4' },
      { type: 'img', url: 'javascript:alert(1)' },
      { type: 'other', url: 'https://example.com/unknown' },
    ]),
    music: '{"title":"Song","artist":"Artist","url":"https://example.com/song"}',
    created_at: time, updated_at: time,
  });
  assert.equal(moment.id, `moment-${time}`);
  assert.equal(moment.date, '2026-10-17 08:30');
  assert.equal(moment.content, '第一行\n第二行');
  assert.deepEqual(moment.tags, ['日常']);
  assert.deepEqual(moment.media.map((item) => item.type), ['image', 'video']);
  assert.equal(moment.music.title, 'Song');
  assert.equal(moment.likes, 0);
  assert.equal(moment.pin, false);
  assert.equal(moment.created_at, undefined);
  assert.equal(moment.updated_at, undefined);
  assert.equal(rowToMoment({ time: time / 1000 }).date, moment.date);
  assert.equal(rowToMoment({ time, pin: 1 }).pin, true);
  assert.equal(rowToMoment({ time, pin: '1' }).pin, true);
  assert.equal(rowToMoment({ time, pin: 'true' }).pin, true);
  assert.equal(rowToMoment({ time, pin: 'TRUE' }).pin, true);
  assert.equal(rowToMoment({ time, pin: '0' }).pin, false);
  assert.equal(rowToMoment({ time, pin: 0 }).pin, false);
  assert.equal(rowToMoment({ time, pin: null }).pin, false);
});

test('malformed optional moment metadata remains safe to display', () => {
  const moment = rowToMoment({ time: 0, tags: 'broken', media: '{}', music: '{"url":"data:text/html,test"}' });
  assert.equal(moment.date, '1970-01-01 08:00');
  assert.deepEqual(moment.tags, []);
  assert.deepEqual(moment.media, []);
  assert.equal(moment.music, null);
  assert.throws(() => rowToMoment({ time: 'not-a-timestamp' }));
});

test('moments endpoint queries only the separate moments database and keeps empty results empty', async () => {
  const response = await worker.fetch(new Request('https://example.test/api/moments'), {
    DB: { prepare() { assert.fail('Moments must never query the article database'); } },
    MOMENTS_DB: { prepare(sql) {
      assert.match(sql, /^SELECT time, content, media, tags, location, music, pin FROM articles ORDER BY pin DESC, time DESC$/);
      return { async all() { return { results: [] }; } };
    } },
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
  assert.deepEqual(await response.json(), { moments: [] });
});

test('moments endpoint returns normalized database records', async () => {
  const response = await worker.fetch(new Request('https://example.test/api/moments'), {
    MOMENTS_DB: { prepare() { return { async all() { return { results: [
      { time: 0, content: '真实动态', tags: '["日常"]', media: '[]' },
    ] }; } }; } },
  });
  const body = await response.json();
  assert.equal(body.moments[0].content, '真实动态');
  assert.deepEqual(body.moments[0].tags, ['日常']);
});

test('moment client preserves empty results, reports failures and forwards cancellation', async () => {
  const api = await import(await typescriptUrl('../src/api/moments.ts', {
    './client': moduleUrl('export const CONTENT_API_BASE = "https://example.test";'),
  }));
  const originalFetch = globalThis.fetch;
  const controller = new AbortController();
  try {
    globalThis.fetch = async (url, options) => {
      assert.equal(url, 'https://example.test/api/moments');
      assert.equal(options.signal, controller.signal);
      return Response.json({ moments: [] });
    };
    assert.deepEqual(await api.fetchMoments(controller.signal), []);
    globalThis.fetch = async () => new Response('', { status: 503 });
    await assert.rejects(api.fetchMoments(), /503/);
    globalThis.fetch = async () => Response.json({ articles: [] });
    await assert.rejects(api.fetchMoments(), /Invalid moments response/);
    globalThis.fetch = async () => { throw new Error('aborted'); };
    await assert.rejects(api.fetchMoments(controller.signal), /aborted/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
