import type { ComponentType } from 'react';
import GithubSlugger from 'github-slugger';
import { fetchContentJson } from './client';

export interface Article {
  id: string;
  title: { [key: string]: string } | string;
  summary?: { [key: string]: string } | string;
  content?: { [key: string]: string } | string;
  Content?: ComponentType;
  headings?: { depth: number; slug: string; text: string }[];
  date: string;
  author?: string;
  cover?: string;
  featuredImage?: string;
  tags?: string[];
  pinned?: boolean;
  path?: string;
  chars?: number;
}

export interface ArticleIndex {
  updatedAt?: string;
  articles: Article[];
}

const HEADING_REGEX = /^(#{1,6})\s+(.+)$/gm;

export function parseHeadings(content: string): { depth: number; slug: string; text: string }[] {
  const headings: { depth: number; slug: string; text: string }[] = [];
  const slugger = new GithubSlugger();
  let match;
  while ((match = HEADING_REGEX.exec(content)) !== null) {
    headings.push({ depth: match[1].length, slug: slugger.slug(match[2]), text: match[2] });
  }
  return headings;
}

export function fetchArticleIndex(signal?: AbortSignal): Promise<ArticleIndex> {
  return fetchContentJson<ArticleIndex>('/api/articles', signal);
}

/** 文章统一从内容 Worker（D1 数据库）加载。 */
export async function fetchArticles(signal?: AbortSignal): Promise<Article[]> {
  const idx = await fetchArticleIndex(signal);
  return Array.isArray(idx.articles) ? idx.articles : [];
}

export function fetchArticle(id: string, signal?: AbortSignal): Promise<Article> {
  return fetchContentJson<Article>(`/api/articles/${encodeURIComponent(id)}`, signal);
}
