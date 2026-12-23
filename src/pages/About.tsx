import React from "react";
import styled from "styled-components";
import Layout from "../Layout";
import { siteConfig } from "../config/site";
import { useLocale } from "../i18n/useLocale";
import { useCardStyle } from "../stores/themeStore";

export default function About() {
  const { cardStyle } = useCardStyle();
  const { locale, siteName } = useLocale();

  React.useEffect(() => {
    document.title = `${locale === "zh-CN" ? "关于" : "About"} — ${siteName}`;
  }, [locale, siteName]);

  const rawBio = locale === "zh-CN"
    ? siteConfig.author.bio?.zh
    : siteConfig.author.bio?.en;
  const bio = (rawBio || "").replace(/\$\{siteName\}/g, siteName);

  return (
    <Layout>
      <AboutPage>
        <div className="about-content" data-card={cardStyle}>
          <h1 className="about-title">
            {locale === "zh-CN" ? "关于" : "About"}
          </h1>
          <p className="about-bio">{bio}</p>
        </div>
      </AboutPage>
    </Layout>
  );
}

const AboutPage = styled.div`
  width: 100%;
  flex: 1;
  display: flex;
  justify-content: center;
  align-items: center;
  position: relative;
  z-index: 10;

  .about-content {
    width: 100%;
    padding: 48px 40px;
    text-align: center;

    @media (max-width: 48rem) {
      padding: 32px 20px;
    }
  }

  .about-title {
    font-size: var(--text-page-title);
    font-family: var(--title-font);
    margin-bottom: 24px;
    background: linear-gradient(
      135deg,
      var(--main-color),
      oklch(0.645032 0.215403 16.439)
    );
    background-clip: text;
    -webkit-background-clip: text;
    -webkit-text-fill-color: oklch(0 0 0 / 0);
    color: transparent;
    line-height: var(--leading-heading);

  }

  .about-bio {
    font-size: var(--text-reading);
    line-height: var(--leading-reading);
    color: var(--text-1);
    white-space: pre-wrap;

  }
`;
