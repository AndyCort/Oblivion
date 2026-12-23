// 内容 API 地址：优先取 VITE_CONTENT_API_URL（内容 Worker 地址），
// 未配置时回退到生产 Worker（Cloudflare Pages 构建无需再手动配环境变量）。
// 以后换了自定义域名，只需要改这一处默认值。
const DEFAULT_CONTENT_API = 'https://oblivion-content.chemshen.workers.dev';
export const CONTENT_API_BASE = (import.meta.env.VITE_CONTENT_API_URL as string || DEFAULT_CONTENT_API).replace(/\/+$/, '');

export async function fetchContentJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${CONTENT_API_BASE}${path}`, { signal });
  if (!res.ok) throw new Error(`Failed to fetch ${path}: ${res.status}`);
  return res.json() as Promise<T>;
}
