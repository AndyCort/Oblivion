import { validatePublish } from './validation';
import { listMoments } from './moments';
/**
 * Oblivion 内容 API（Cloudflare Worker + D1）
 *
 * 公开只读接口（任何人可访问，不含任何内部路径）：
 *   GET /api/moments         动态列表（独立的 oblivion-moments D1 数据库）
 *   GET /api/articles        文章列表（元数据，不含正文）
 *   GET /api/articles/:id    单篇文章（含正文）
 *
 * 内部发布接口（需 x-publish-secret 请求头，供 Oblivion-CMS 调用）：
 *   POST /api/publish        全量 upsert（已解析的文章对象）
 */

import { cache } from 'cloudflare:workers';

export interface Env {
  DB: D1Database;
  MOMENTS_DB: D1Database;
  PUBLISH_SECRET?: string;
}

const JSON_FIELDS = ['title', 'summary', 'content', 'tags'] as const;

// 缓存策略：浏览器不缓存（no-cache，发布即生效），
// Cloudflare 边缘缓存 5 分钟（cdn-cache-control，发布时由发布接口主动清除）。
const cacheHeaders: Record<string, string> = {
  'Cache-Control': 'no-cache',
  'cdn-cache-control': 'max-age=300',
};

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, x-publish-secret',
};

/**
 * 发布写入成功后主动清除 /api/articles 相关缓存（含文章详情 /api/articles/:id），
 * 让新内容立即可见，不用等边缘缓存 5 分钟过期。
 */
async function purgeArticleCache(): Promise<void> {
  try {
    const result = await cache.purge({ purgeEverything: true });
    if (!result || result.success !== true) {
      console.error('清除文章缓存失败:', JSON.stringify(result));
    } else {
      console.log('已清除本 Worker 的缓存');
    }
  } catch (err) {
    console.error('清除文章缓存异常:', err instanceof Error ? err.message : err);
  }
}

function parseJsonField(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return value;
  try {
    return JSON.parse(trimmed);
  } catch {
    return value;
  }
}

function rowToArticle(row: Record<string, unknown>): Record<string, unknown> {
  const article: Record<string, unknown> = { ...row };
  // source_path 是内部字段，绝不出现在任何公开响应里
  delete article.source_path;
  for (const field of JSON_FIELDS) {
    if (article[field] != null) article[field] = parseJsonField(article[field]);
  }
  article.pinned = !!article.pinned;
  return article;
}

function json(data: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders,
      ...extra,
    },
  });
}

async function ensureSchema(db: D1Database): Promise<void> {
  await db
    .prepare(
      'CREATE TABLE IF NOT EXISTS articles (' +
        'id TEXT PRIMARY KEY, ' +
        'source_path TEXT, ' +
        "title TEXT NOT NULL DEFAULT '', " +
        "summary TEXT NOT NULL DEFAULT '', " +
        "author TEXT NOT NULL DEFAULT '', " +
        "date TEXT NOT NULL DEFAULT '', " +
        "tags TEXT NOT NULL DEFAULT '[]', " +
        "cover TEXT NOT NULL DEFAULT '', " +
        'pinned INTEGER NOT NULL DEFAULT 0, ' +
        "content TEXT NOT NULL DEFAULT '', " +
        'chars INTEGER NOT NULL DEFAULT 0, ' +
        "updated_at TEXT NOT NULL DEFAULT (datetime('now'))" +
        ')',
    )
    .run();
  await db
    .prepare('CREATE UNIQUE INDEX IF NOT EXISTS idx_articles_source_path ON articles (source_path)')
    .run();
}

const CHUNK = 50;

// 只对对象/数组做 JSON 编码，纯字符串原样存储，避免多出引号
function storeField(value: unknown): string {
  if (value && typeof value === 'object') return JSON.stringify(value);
  return String(value ?? '');
}

async function upsertArticles(db: D1Database, articles: Array<Record<string, unknown>>): Promise<number> {
  const stmt = db.prepare(`
    INSERT INTO articles (id, source_path, title, summary, author, date, tags, cover, pinned, content, chars, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(id) DO UPDATE SET
      source_path = excluded.source_path,
      title = excluded.title,
      summary = excluded.summary,
      author = excluded.author,
      date = excluded.date,
      tags = excluded.tags,
      cover = excluded.cover,
      pinned = excluded.pinned,
      content = excluded.content,
      chars = excluded.chars,
      updated_at = datetime('now')
  `);

  let written = 0;
  for (let i = 0; i < articles.length; i += CHUNK) {
    const batch = articles.slice(i, i + CHUNK).map((a) =>
      stmt.bind(
        String(a.id ?? ''),
        a.sourcePath ? String(a.sourcePath) : null,
        storeField(a.title),
        storeField(a.summary),
        String(a.author ?? ''),
        String(a.date ?? ''),
        storeField(Array.isArray(a.tags) ? a.tags : []),
        String(a.cover ?? ''),
        a.pinned ? 1 : 0,
        storeField(a.content),
        Number(a.chars ?? 0),
      ),
    );
    const results = await db.batch(batch);
    written += results.reduce((n, r) => n + r.meta.changes, 0);
  }
  return written;
}

async function deleteMissing(db: D1Database, activeIds: string[]): Promise<number> {
  const existing = await db.prepare('SELECT id FROM articles').all<{ id: string }>();
  const keep = new Set(activeIds);
  const stale = (existing.results || []).map((r) => r.id).filter((id) => !keep.has(id));

  let deleted = 0;
  for (let i = 0; i < stale.length; i += CHUNK) {
    const chunkIds = stale.slice(i, i + CHUNK);
    const placeholders = chunkIds.map(() => '?').join(',');
    const res = await db
      .prepare(`DELETE FROM articles WHERE id IN (${placeholders})`)
      .bind(...chunkIds)
      .run();
    deleted += res.meta.changes;
  }
  return deleted;
}

async function handleList(db: D1Database): Promise<Response> {
  const { results } = await db
    .prepare(
      `SELECT id, title, summary, author, date, tags, cover, pinned, chars, updated_at
       FROM articles
       ORDER BY pinned DESC, date DESC, id ASC`,
    )
    .all<Record<string, unknown>>();
  return json({ articles: results.map(rowToArticle) }, 200, cacheHeaders);
}

async function handleGet(db: D1Database, id: string): Promise<Response> {
  const row = await db.prepare('SELECT * FROM articles WHERE id = ?').bind(id).first<Record<string, unknown>>();
  if (!row) return json({ error: 'Article not found' }, 404);
  return json(rowToArticle(row), 200, cacheHeaders);
}

async function verifyPublishSecret(provided: string | null, expected?: string): Promise<boolean> {
  if (!provided || !expected) return false;
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(provided)),
    crypto.subtle.digest('SHA-256', encoder.encode(expected)),
  ]);
  const bytesA = new Uint8Array(a);
  const bytesB = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < bytesA.length; i++) {
    diff |= bytesA[i] ^ bytesB[i];
  }
  return diff === 0;
}

async function handlePublish(env: Env, request: Request): Promise<Response> {
  if (!(await verifyPublishSecret(request.headers.get('x-publish-secret'), env.PUBLISH_SECRET))) {
    return json({ error: 'Forbidden' }, 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }

  if (!validatePublish(body)) return json({ error: 'Invalid publish payload' }, 400);
  const { articles } = body;
  const activeIds = body.activeIds ?? articles.map((a) => a.id);

  await ensureSchema(env.DB);
  const published = await upsertArticles(env.DB, articles);
  const deleted = await deleteMissing(env.DB, activeIds);
  await purgeArticleCache();
  return json({ ok: true, published, deleted });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: corsHeaders });
      }

      const { pathname } = new URL(request.url);

      if (request.method === 'GET' && pathname === '/api/moments') {
        return json({ moments: await listMoments(env.MOMENTS_DB) }, 200, { 'Cache-Control': 'no-store' });
      }

      if (request.method === 'GET' && pathname === '/api/articles') {
        return await handleList(env.DB);
      }

      const match = pathname.match(/^\/api\/articles\/([^/]+)$/);
      if (match && request.method === 'GET') {
        let id: string;
        try {
          id = decodeURIComponent(match[1]);
        } catch {
          return json({ error: 'Invalid article id' }, 400);
        }
        return await handleGet(env.DB, id);
      }

      if (request.method === 'POST' && pathname === '/api/publish') {
        return await handlePublish(env, request);
      }

      return json({ error: 'Not found' }, 404);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('handler error:', message, err instanceof Error ? (err.stack || '') : '');
      return json({ error: 'Internal server error' }, 500);
    }
  },
};
