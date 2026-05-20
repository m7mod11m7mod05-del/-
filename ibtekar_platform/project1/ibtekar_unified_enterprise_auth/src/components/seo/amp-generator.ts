/**
 * AMP Page Generator
 * Generate static AMP pages for SEO performance
 */

import { ampConfig, AMPConfig } from "./amp-config";

interface AMPPageOptions {
  title: string;
  description: string;
  canonicalUrl: string;
  ampUrl: string;
  content: string;
  coverImage?: string;
  author?: string;
  publishedAt?: string;
  category?: string;
  tags?: string[];
  isArticle?: boolean;
}

// Generate complete AMP HTML page
export const generateAmpHTML = (options: AMPPageOptions): string => {
  const {
    title,
    description,
    canonicalUrl,
    ampUrl,
    content,
    coverImage,
    author = ampConfig.publisherName,
    publishedAt = new Date().toISOString(),
    category,
    tags = [],
    isArticle = false,
  } = options;

  // Article schema
  const articleSchema = isArticle ? `
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "Article",
      "headline": "${title}",
      "description": "${description}",
      "image": "${coverImage || ampConfig.defaultImage}",
      "datePublished": "${publishedAt}",
      "author": {
        "@type": "Person",
        "name": "${author}"
      },
      "publisher": {
        "@type": "Organization",
        "name": "${ampConfig.publisherName}",
        "logo": {
          "@type": "ImageObject",
          "url": "${ampConfig.publisherLogo}"
        }
      }
    }
    </script>
  ` : "";

  // AMP boilerplate
  const boilerplate = `
    <style amp-boilerplate>body{-webkit-animation:-amp-start 8s steps(1,end) 0s 1 normal both;-moz-animation:-amp-start 8s steps(1,end) 0s 1 normal both;-ms-animation:-amp-start 8s steps(1,end) 0s 1 normal both;animation:-amp-start 8s steps(1,end) 0s 1 normal both}@-webkit-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-moz-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-ms-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-o-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}</style>
    <noscript><style amp-boilerplate>body{-webkit-animation:none;-moz-animation:none;-ms-animation:none;animation:none}</style></noscript>
  `;

  return `<!doctype html>
<html amp lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,minimum-scale=1,initial-scale=1">

  <!-- SEO Meta Tags -->
  <title>${title}</title>
  <meta name="description" content="${description}">
  <link rel="canonical" href="${canonicalUrl}">
  ${articleSchema}

  <!-- AMP Required Scripts -->
  <script async src="https://cdn.ampproject.org/v0.js"></script>
  <script async custom-element="amp-analytics" src="https://cdn.ampproject.org/v0/amp-analytics-0.1.js"></script>
  <script async custom-element="amp-sidebar" src="https://cdn.ampproject.org/v0/amp-sidebar-0.1.js"></script>
  <script async custom-element="amp-social-share" src="https://cdn.ampproject.org/v0/amp-social-share-0.1.js"></script>

  <!-- AMP Boilerplate -->
  ${boilerplate}

  <!-- Custom Styles -->
  <style amp-custom>
    /* Reset & Base */
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #1a1a1a; background: #fff; }
    a { color: inherit; text-decoration: none; }

    /* RTL Support */
    [dir="rtl"] { direction: rtl; text-align: right; }
    [dir="rtl"] .text-right { text-align: right; }
    [dir="rtl"] .text-left { text-align: left; }

    /* Container */
    .container { max-width: 960px; margin: 0 auto; padding: 0 16px; }

    /* Header */
    .site-header { background: #fff; border-bottom: 1px solid #e5e5e5; padding: 16px 0; position: sticky; top: 0; z-index: 100; }
    .site-header .container { display: flex; align-items: center; justify-content: space-between; }
    .logo { display: flex; align-items: center; gap: 8px; font-weight: 700; font-size: 18px; }
    .logo img { width: 32px; height: 32px; }
    .nav-links { display: flex; gap: 24px; }
    .nav-links a { color: #666; font-size: 14px; }
    .nav-links a:hover { color: #1a1a1a; }

    /* Hero */
    .hero { padding: 40px 0; text-align: center; }
    .hero h1 { font-size: 32px; font-weight: 700; margin-bottom: 16px; line-height: 1.3; }
    .hero p { font-size: 18px; color: #666; max-width: 600px; margin: 0 auto; }

    /* Article */
    .article-header { padding: 32px 0 24px; }
    .category-badge { display: inline-block; padding: 4px 12px; background: rgba(37, 99, 235, 0.1); color: #2563eb; font-size: 12px; font-weight: 600; border-radius: 16px; margin-bottom: 16px; }
    .article-title { font-size: 28px; font-weight: 700; line-height: 1.4; margin-bottom: 24px; }
    .article-meta { display: flex; flex-wrap: wrap; gap: 16px; color: #666; font-size: 14px; padding-bottom: 24px; border-bottom: 1px solid #e5e5e5; }
    .article-meta span { display: flex; align-items: center; gap: 4px; }

    /* Cover Image */
    .cover-image { padding: 24px 0; }
    .cover-image img { width: 100%; border-radius: 12px; }

    /* Content */
    .article-content { padding: 24px 0; font-size: 18px; line-height: 1.8; }
    .article-content h2 { font-size: 24px; font-weight: 700; margin: 32px 0 16px; }
    .article-content h3 { font-size: 20px; font-weight: 600; margin: 24px 0 12px; }
    .article-content p { margin-bottom: 16px; }
    .article-content ul, .article-content ol { margin: 16px 0; padding-right: 24px; }
    .article-content li { margin-bottom: 8px; }
    .article-content blockquote { border-right: 4px solid #2563eb; padding: 16px; background: #f9fafb; margin: 24px 0; font-style: italic; }
    .article-content code { background: #f3f4f6; padding: 2px 6px; border-radius: 4px; font-family: monospace; }
    .article-content pre { background: #1f2937; color: #f9fafb; padding: 16px; border-radius: 8px; overflow-x: auto; margin: 24px 0; }
    .article-content pre code { background: none; padding: 0; }

    /* Tags */
    .tags { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 32px; padding-top: 24px; border-top: 1px solid #e5e5e5; }
    .tag { padding: 4px 12px; background: #f3f4f6; border-radius: 16px; font-size: 12px; color: #666; }

    /* Share */
    .share-section { margin-top: 32px; padding-top: 24px; border-top: 1px solid #e5e5e5; }
    .share-title { font-weight: 600; margin-bottom: 12px; }

    /* Author Box */
    .author-box { background: #f9fafb; border-radius: 12px; padding: 24px; margin-top: 32px; display: flex; gap: 16px; }
    .author-avatar { width: 64px; height: 64px; border-radius: 50%; }
    .author-name { font-weight: 700; margin-bottom: 4px; }
    .author-bio { color: #666; font-size: 14px; }

    /* CTA */
    .cta-box { background: linear-gradient(135deg, #2563eb, #1d4ed8); color: white; border-radius: 12px; padding: 32px; margin-top: 32px; text-align: center; }
    .cta-box h3 { font-size: 20px; font-weight: 700; margin-bottom: 8px; }
    .cta-box p { opacity: 0.9; margin-bottom: 16px; }
    .cta-btn { display: inline-block; padding: 12px 24px; background: white; color: #2563eb; font-weight: 700; border-radius: 8px; }

    /* Related Articles */
    .related-section { background: #f9fafb; padding: 48px 0; }
    .related-section h2 { font-size: 24px; font-weight: 700; margin-bottom: 24px; }
    .related-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 24px; }
    .related-card { background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
    .related-card img { width: 100%; height: 160px; object-fit: cover; }
    .related-card-content { padding: 16px; }
    .related-card-category { font-size: 12px; color: #2563eb; font-weight: 600; }
    .related-card-title { font-weight: 600; margin-top: 4px; line-height: 1.4; }

    /* Footer */
    .site-footer { background: #1f2937; color: white; padding: 32px 0; text-align: center; }
    .footer-links { display: flex; justify-content: center; gap: 24px; margin-bottom: 16px; font-size: 14px; }
    .footer-links a { color: #9ca3af; }
    .footer-copyright { color: #9ca3af; font-size: 12px; }

    /* Mobile */
    @media (max-width: 640px) {
      .article-title { font-size: 24px; }
      .article-content { font-size: 16px; }
      .nav-links { display: none; }
    }
  </style>
</head>
<body dir="rtl">
  <!-- Header -->
  <header class="site-header">
    <div class="container">
      <a href="/" class="logo">
        <amp-img src="${ampConfig.publisherLogo}" alt="${ampConfig.publisherName}" width="32" height="32" layout="fixed"></amp-img>
        <span>${ampConfig.publisherName}</span>
      </a>
      <nav class="nav-links">
        <a href="/blog">المدونة</a>
        <a href="/videos">الفيديو</a>
        <a href="/about">عن المنصة</a>
      </nav>
    </div>
  </header>

  <!-- Article Header -->
  ${category ? `<div class="container"><span class="category-badge">${category}</span></div>` : ''}

  <article class="container">
    <header class="article-header">
      <h1 class="article-title">${title}</h1>
      <div class="article-meta">
        <span>${author}</span>
        <span>${new Date(publishedAt).toLocaleDateString("ar-SA")}</span>
        ${tags.length > 0 ? `<span>${tags.join(", ")}</span>` : ''}
      </div>
    </header>

    <!-- Cover Image -->
    ${coverImage ? `
    <div class="cover-image">
      <amp-img src="${coverImage}" alt="${title}" width="1200" height="630" layout="responsive"></amp-img>
    </div>
    ` : ''}

    <!-- Content -->
    <div class="article-content">
      ${content}
    </div>

    <!-- Tags -->
    ${tags.length > 0 ? `
    <div class="tags">
      ${tags.map(tag => `<span class="tag">#${tag}</span>`).join("")}
    </div>
    ` : ''}

    <!-- Share -->
    <div class="share-section">
      <div class="share-title">شارك المقال</div>
      <amp-social-share type="twitter" width="40" height="40"></amp-social-share>
      <amp-social-share type="facebook" width="40" height="40"></amp-social-share>
      <amp-social-share type="linkedin" width="40" height="40"></amp-social-share>
      <amp-social-share type="whatsapp" width="40" height="40"></amp-social-share>
    </div>

    <!-- Author Box -->
    <div class="author-box">
      <amp-img src="${article.author?.avatar || ampConfig.publisherLogo}" alt="${author}" width="64" height="64" layout="fixed" class="author-avatar"></amp-img>
      <div>
        <div class="author-name">${author}</div>
        <div class="author-bio">${ampConfig.publisherName}</div>
      </div>
    </div>

    <!-- CTA -->
    <div class="cta-box">
      <h3>انضم إلى مجتمع رواد الأعمال</h3>
      <p>سجل الآن واحصل على فرص التواصل مع المستثمرين والـ mentors</p>
      <a href="/auth" class="cta-btn">ابدأ مجاناً</a>
    </div>
  </article>

  <!-- Related Articles Placeholder -->
  <section class="related-section">
    <div class="container">
      <h2>مقالات ذات صلة</h2>
      <div class="related-grid">
        <!-- Populated by backend -->
      </div>
    </div>
  </section>

  <!-- Footer -->
  <footer class="site-footer">
    <div class="container">
      <a href="/" class="logo" style="justify-content: center; margin-bottom: 16px;">
        <amp-img src="${ampConfig.publisherLogo}" alt="${ampConfig.publisherName}" width="32" height="32" layout="fixed"></amp-img>
        <span>${ampConfig.publisherName}</span>
      </a>
      <div class="footer-links">
        <a href="/about">عن المنصة</a>
        <a href="/contact">تواصل معنا</a>
        <a href="/privacy">الخصوصية</a>
        <a href="/terms">الشروط</a>
      </div>
      <p class="footer-copyright">© ${new Date().getFullYear()} ${ampConfig.publisherName}. جميع الحقوق محفوظة.</p>
      <a href="${canonicalUrl}" style="display: block; margin-top: 16px; font-size: 12px; color: #9ca3af;">عرض النسخة الكاملة ←</a>
    </div>
  </footer>

  <!-- Analytics -->
  <amp-analytics type="googleanalytics">
    <script type="application/json">
    {
      "vars": {
        "account": "${ampConfig.googleAnalyticsId}"
      },
      "triggers": {
        "trackPageview": {
          "on": "visible",
          "request": "pageview"
        }
      }
    }
    </script>
  </amp-analytics>
</body>
</html>`;
};

// Generate AMP page for a blog post
export const generateBlogPostAmpPage = (post: {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  coverImage: string;
  author: string;
  publishedAt: string;
  category: string;
  tags: string[];
}): string => {
  const canonicalUrl = `${ampConfig.canonicalUrl}/blog/${post.slug}`;
  const ampUrl = `${ampConfig.canonicalUrl}/amp/blog/${post.slug}`;

  return generateAmpHTML({
    title: post.title,
    description: post.excerpt,
    canonicalUrl,
    ampUrl,
    content: post.content,
    coverImage: post.coverImage,
    author: post.author,
    publishedAt: post.publishedAt,
    category: post.category,
    tags: post.tags,
    isArticle: true,
  });
};

// Generate AMP page for a video
export const generateVideoAmpPage = (video: {
  slug: string;
  title: string;
  description: string;
  thumbnail: string;
  videoUrl: string;
  duration: string;
  publishedAt: string;
  category: string;
  tags: string[];
}): string => {
  const canonicalUrl = `${ampConfig.canonicalUrl}/videos/${video.slug}`;
  const ampUrl = `${ampConfig.canonicalUrl}/amp/videos/${video.slug}`;

  const content = `
    <div style="margin-bottom: 24px;">
      <amp-video width="1280" height="720" src="${video.videoUrl}" layout="responsive" controls poster="${video.thumbnail}"></amp-video>
      <p style="margin-top: 12px; color: #666; font-size: 14px;">المدة: ${video.duration}</p>
    </div>
    <p>${video.description}</p>
  `;

  return generateAmpHTML({
    title: video.title,
    description: video.description,
    canonicalUrl,
    ampUrl,
    content,
    coverImage: video.thumbnail,
    publishedAt: video.publishedAt,
    category: video.category,
    tags: video.tags,
    isArticle: false,
  });
};

// Generate AMP for landing pages
export const generateLandingPageAmp = (page: {
  slug: string;
  title: string;
  description: string;
  content: string;
  coverImage?: string;
}): string => {
  const canonicalUrl = `${ampConfig.canonicalUrl}/${page.slug}`;
  const ampUrl = `${ampConfig.canonicalUrl}/amp/${page.slug}`;

  return generateAmpHTML({
    title: page.title,
    description: page.description,
    canonicalUrl,
    ampUrl,
    content: page.content,
    coverImage: page.coverImage,
    isArticle: false,
  });
};

// Export all generators
export default {
  generateAmpHTML,
  generateBlogPostAmpPage,
  generateVideoAmpPage,
  generateLandingPageAmp,
};