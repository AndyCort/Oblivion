import { Link } from "react-router-dom";
import styled from "styled-components";
import { ArrowRight } from "lucide-react";
import { useLocale } from "../../../i18n/useLocale";
import { getLocalizedField } from "../../../i18n/utils";
import { useArticles } from "../../../hooks/useArticles";
import { useCardStyle } from "../../../stores/themeStore";

export function LatestArticle({ className, "data-card": customCard }: { className?: string; "data-card"?: string } = {}) {
  const { cardStyle } = useCardStyle();
  const { locale, t } = useLocale();
  const { articles } = useArticles();
  const latest = articles[0];
  if (!latest) return null;
  const summary = getLocalizedField(latest.summary, locale);

  return (
    <Widget data-card={customCard ?? cardStyle} className={className}>
      <div className="title" data-slot="title">
        {t("home.latest.title")}
      </div>
      <Link to={`/articles/${encodeURIComponent(latest.id)}`} className="widget-link">
        <div className="article-body">
          <span className="article-name">
            {getLocalizedField(latest.title, locale)}
          </span>
          {summary && <p className="article-summary">{summary}</p>}
        </div>
        <div className="article-meta">
          <time dateTime={latest.date.slice(0, 10)}>{latest.date.slice(0, 10)}</time>
          <span className="read-hint">
            {locale === "zh-CN" ? "阅读" : "Read"}
            <ArrowRight size={13} aria-hidden="true" />
          </span>
        </div>
      </Link>
    </Widget>
  );
}

const Widget = styled.div`
  width: 100%;
  height: 100%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  line-height: var(--leading-ui);
  box-sizing: border-box;
  padding: clamp(8px, 1.8vw, 24px) clamp(6px, 1.6vw, 20px);

  @media (max-width: 48rem) {
    border-radius: 12px;
  }

  .title {
    font-size: clamp(0.6rem, 1.2vw, var(--text-meta));
    font-weight: var(--weight-strong);
    letter-spacing: normal;
    text-transform: uppercase;
    color: var(--text-3);
    flex-shrink: 0;
  }

  .widget-link {
    &:focus-visible { outline: 2px solid var(--main-color); outline-offset: 4px; }
    &:hover .article-name,
    &:focus-visible .article-name {
      color: var(--main-color);
    }
    &:hover .read-hint,
    &:focus-visible .read-hint {
      color: var(--main-color);
    }

    color: inherit;
    text-decoration: none;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: clamp(3px, 1vw, 8px);
    margin-top: clamp(4px, 1vw, 8px);
    flex: 1;
    min-height: 0;
  }

  .article-body {
    min-height: 0;
    overflow: hidden;
  }

  .article-name {
    font-size: clamp(0.72rem, 1.6vw, var(--text-body));
    font-weight: var(--weight-strong);
    color: var(--text-1);
    line-height: var(--leading-ui);
    display: -webkit-box;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
    transition: color 0.2s ease;

    overflow-wrap: anywhere;
  }

  .article-summary {
    margin: clamp(4px, 0.8vw, 8px) 0 0;
    font-size: clamp(0.65rem, 1.2vw, var(--text-meta));
    color: var(--text-2);
    line-height: var(--leading-ui);
    display: -webkit-box;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;

    @media (max-width: 48rem) {
      display: none;
    }
  }

  .article-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: clamp(0.6rem, 1.2vw, var(--text-meta));
    color: var(--text-3);
    font-variant-numeric: tabular-nums;
  }

  .read-hint {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    color: var(--text-2);
    transition: color 0.2s ease;

    @media (max-width: 48rem) {
      display: none;
    }
  }
`;
