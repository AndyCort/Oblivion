import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import styled from 'styled-components';
import Layout from '../Layout';
import ArticleCard from '../components/articles/ArticleCard';

import { useArticles } from '../hooks/useArticles';
import { useLocale } from '../i18n/useLocale';
import { useCardStyle } from '../stores/themeStore';
import Pagination from '../components/common/Pagination';
import { Newspaper, FolderOpen, RefreshCw } from 'lucide-react';

export default function Articles() {
  const { cardStyle } = useCardStyle();
  const { locale, siteName } = useLocale();
  const { articles: remoteArticles, loading, error, retry } = useArticles();
  const [searchParams, setSearchParams] = useSearchParams();

  const articles = useMemo(() => {
    return remoteArticles.map((a) => ({
      slug: a.id,
      title: a.title,
      summary: a.summary,
      author: a.author,
      date: a.date,
      tags: a.tags || [],
      cover: a.cover || a.featuredImage,
      pinned: a.pinned,
      chars: a.chars,
    }));
  }, [remoteArticles]);

  const topTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const article of articles) {
      for (const tag of article.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 8);
  }, [articles]);

  const activeTag = searchParams.get('tag') ?? '';
  const filteredArticles = useMemo(
    () => (activeTag ? articles.filter((a) => a.tags.includes(activeTag)) : articles),
    [articles, activeTag]
  );

  const [currentPage, setCurrentPage] = useState(1);
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTag]);
  const PAGE_SIZE = 6;
  const totalPages = Math.max(1, Math.ceil(filteredArticles.length / PAGE_SIZE));

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [totalPages, currentPage]);

  const selectTag = (tag: string) => {
    setCurrentPage(1);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (tag) next.set('tag', tag);
      else next.delete('tag');
      return next;
    }, { replace: true });
  };

  const visibleArticles = filteredArticles.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const pageTitle = locale === "zh-CN" ? "文章" : "Articles";
  const pageSubtitle = locale === "zh-CN"
    ? "探索技术、生活与思考的交汇点"
    : "Exploring the intersection of technology, life, and thoughts.";

  useEffect(() => {
    document.title = `${pageTitle} — ${siteName}`;
  }, [pageTitle, siteName]);

  return (
    <Layout>
      <ArticlesPage>
        <header className="articles-header" data-card={cardStyle}>
          <div className="header-content">
            <h1 className="page-title">{pageTitle}</h1>
            <p className="page-subtitle">{pageSubtitle}</p>
          </div>

          <div className="stats-row">
            <span className="stat-item">
              <Newspaper size={18} />
              <strong>{filteredArticles.length}</strong>
              {locale === "zh-CN" ? "篇文章" : "Articles"}
            </span>
          </div>
        </header>

        {!loading && topTags.length > 0 && (
          <div
            className="articles-filter"
            data-card={cardStyle}
            role="group"
            aria-label={locale === "zh-CN" ? "按标签筛选文章" : "Filter articles by tag"}
          >
            <button
              type="button"
              className="filter-chip"
              aria-pressed={!activeTag}
              onClick={() => selectTag('')}
            >
              <span>{locale === "zh-CN" ? "全部" : "All"}</span>
              <small>{articles.length}</small>
            </button>
            {topTags.map(([tag, count]) => (
              <button
                key={tag}
                type="button"
                className="filter-chip"
                aria-pressed={activeTag === tag}
                onClick={() => selectTag(activeTag === tag ? '' : tag)}
              >
                <span>{tag}</span>
                <small>{count}</small>
              </button>
            ))}
          </div>
        )}

        <section className="articles-section">
          {loading ? (
            <p role="status">{locale === "zh-CN" ? "加载中…" : "Loading…"}</p>
          ) : error ? (
            <div className="empty-state" data-card={cardStyle} role="alert">
              <h3>{locale === "zh-CN" ? "文章加载失败" : "Failed to load articles"}</h3>
              <button type="button" className="retry-btn" data-button={cardStyle} onClick={() => void retry()}>
                <RefreshCw size={15} aria-hidden="true" />
                <span>{locale === "zh-CN" ? "重试" : "Retry"}</span>
              </button>
            </div>
          ) : filteredArticles.length > 0 ? (
            <div className="article-grid">
              {visibleArticles.map((article) => (
                <div className="article-item" key={article.slug}>
                  <ArticleCard
                    title={article.title}
                    summary={article.summary}
                    author={article.author}
                    date={article.date}
                    tags={article.tags}
                    cover={article.cover}
                    slug={article.slug}
                    pinned={article.pinned}
                    chars={article.chars}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state" data-card={cardStyle}>
              <div className="empty-icon"><FolderOpen size={48} /></div>
              <h3>{locale === "zh-CN" ? "暂无文章" : "No articles"}</h3>
            </div>
          )}

          <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={handlePageChange} />
        </section>
      </ArticlesPage>
    </Layout>
  );
}

// Styled Components
const ArticlesPage = styled.div`
  width: 100%;
  box-sizing: border-box;

  .articles-header {
    padding: 32px 36px;
    margin-bottom: 20px;
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 24px;
    text-align: left;
    transition: transform 0.3s ease, box-shadow 0.3s ease;

    &:hover {
      transform: translateY(-2px);
    }

    @media (max-width: 48rem) {
      flex-direction: column;
      align-items: center;
      text-align: center;
      padding: 28px 20px;
      gap: 16px;
      margin-bottom: 16px;
    }
  }

  .header-content {
    min-width: 0;
  }

  .header-content p {
    color: var(--text-2);
  }

  .page-title {
    font-size: var(--text-page-title);
    font-family: var(--title-font);
    margin-bottom: 8px;
    color: var(--text-0);
    line-height: var(--leading-heading);
  }

  .page-subtitle {
    font-size: var(--text-body);
    color: var(--text-2);
    margin: 0;
    line-height: var(--leading-body);
  }

  .stats-row {
    display: inline-flex;
    flex-wrap: wrap;
    max-width: 100%;
    flex-shrink: 0;
    align-items: center;
    gap: 12px;
    padding: 8px 18px;
    background: var(--bg-2);
    border: var(--border);
    border-radius: 999px;
    font-size: var(--text-meta);
    color: var(--text-1);
    font-variant-numeric: tabular-nums;

    @media (max-width: 30rem) {
      gap: 8px;
      padding: 6px 14px;
    }
  }

  .stat-item {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;

    svg {
      color: var(--main-color);
    }
  }

  .articles-filter {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    padding: 10px 14px;
    margin-bottom: 24px;
    border-radius: 20px;

    @media (max-width: 48rem) {
      justify-content: center;
      padding: 10px 12px;
      margin-bottom: 18px;
    }
  }

  .filter-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 14px;
    border-radius: 999px;
    background: var(--bg-2);
    border: var(--border);
    color: var(--text-1);
    font-size: var(--text-meta);
    line-height: var(--leading-ui);
    cursor: pointer;
    transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease;

    small {
      font-size: var(--text-caption);
      color: var(--text-3);
      font-variant-numeric: tabular-nums;
    }

    &:hover:not([aria-pressed="true"]) {
      border-color: var(--main-color);
      color: var(--main-color);
    }

    &[aria-pressed="true"] {
      background: var(--main-color);
      color: var(--on-main);
      border-color: var(--main-color);
      font-weight: var(--weight-strong);

      small {
        color: var(--on-main);
        opacity: 0.9;
      }
    }

    &:focus-visible {
      outline: 2px solid var(--main-color);
      outline-offset: 2px;
    }
  }

  .article-grid {
    display: flex;
    flex-direction: column;
    gap: 28px;
    width: 100%;
  }

  .article-item {
    transition: opacity 0.3s ease, transform 0.3s ease;
  }

  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 60px 20px;
    text-align: center;
    margin: 20px 0;

    .empty-icon {
      font-size: 3rem;
      color: var(--main-color);
      opacity: 0.7;
      margin-bottom: 16px;
    }

    h3 {
      font-size: var(--text-section);
      margin-bottom: 8px;
    }

    .retry-btn {
      margin-top: 12px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 18px;
      font-size: var(--text-meta);
      cursor: pointer;
    }
  }
`;
