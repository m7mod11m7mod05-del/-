/**
 * AMP Article Page Component
 * Accelerated Mobile Pages optimized article view
 */

import { useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Calendar,
  Clock,
  User,
  Share2,
  ArrowRight,
  ChevronRight,
  Eye,
  Heart,
  MessageCircle
} from "lucide-react";
import SEOHead from "./SEOHead";
import { ampConfig } from "./amp-config";

interface Author {
  name: string;
  avatar: string;
  bio: string;
}

interface AMPArticlePageProps {
  article: {
    title: string;
    slug: string;
    excerpt: string;
    content: string;
    coverImage: string;
    category: string;
    tags: string[];
    publishedAt: string;
    updatedAt: string;
    readingTime: string;
    views: number;
    author: Author;
  };
  relatedArticles?: Array<{
    slug: string;
    title: string;
    thumbnail: string;
    category: string;
  }>;
}

const AMPArticlePage = ({ article, relatedArticles = [] }: AMPArticlePageProps) => {
  // Add canonical link for AMP
  useEffect(() => {
    // Add structured data for AMP
    const script = document.createElement("script");
    script.setAttribute("custom-element", "amp-analytics");
    script.setAttribute("src", "https://cdn.ampproject.org/v0/amp-analytics-0.1.js");
    document.head.appendChild(script);

    return () => {
      document.head.removeChild(script);
    };
  }, []);

  const pageUrl = `https://ibtekar.com/blog/${article.slug}`;

  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.excerpt,
    image: article.coverImage,
    datePublished: article.publishedAt,
    dateModified: article.updatedAt,
    author: {
      "@type": "Person",
      name: article.author.name,
    },
    publisher: {
      "@type": "Organization",
      name: ampConfig.publisherName,
      logo: {
        "@type": "ImageObject",
        url: ampConfig.publisherLogo,
      },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": pageUrl,
    },
  };

  // AMP-compatible social share URLs
  const shareToTwitter = `https://twitter.com/intent/tweet?url=${encodeURIComponent(pageUrl)}&text=${encodeURIComponent(article.title)}`;
  const shareToFacebook = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(pageUrl)}`;
  const shareToLinkedIn = `https://www.linkedin.com/shareArticle?mini=true&url=${encodeURIComponent(pageUrl)}&title=${encodeURIComponent(article.title)}`;
  const shareToWhatsApp = `https://api.whatsapp.com/send?text=${encodeURIComponent(article.title + " " + pageUrl)}`;

  return (
    <>
      {/* SEO Head */}
      <SEOHead
        title={`${article.title} - ${ampConfig.publisherName}`}
        description={article.excerpt}
        keywords={article.tags}
        type="article"
        canonicalUrl={pageUrl}
        ogImage={article.coverImage}
        ogType="article"
        article={{
          publishedTime: article.publishedAt,
          modifiedTime: article.updatedAt,
          authors: [article.author.name],
          tags: article.tags,
        }}
        twitter={{
          card: "summary_large_image",
          site: "@ibtekarplatform",
        }}
        jsonLd={articleSchema}
      />

      {/* AMP Required Script */}
      <script async src="https://cdn.ampproject.org/v0.js"></script>

      {/* Analytics Script for AMP */}
      <amp-analytics type="googleanalytics">
        <script
          type="application/json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              vars: {
                account: ampConfig.googleAnalyticsId,
              },
              triggers: {
                trackPageview: {
                  on: "visible",
                  request: "pageview",
                },
              },
            }),
          }}
        />
      </amp-analytics>

      {/* Navigation */}
      <nav className="bg-white border-b sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <Link to="/" className="flex items-center gap-2">
              <img
                src={ampConfig.publisherLogo}
                alt={ampConfig.publisherName}
                width="32"
                height="32"
              />
              <span className="font-bold">{ampConfig.publisherName}</span>
            </Link>
            <div className="flex items-center gap-4">
              <Link to="/blog" className="text-sm hover:text-primary">المدونة</Link>
              <Link to="/videos" className="text-sm hover:text-primary">الفيديو</Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Article Header */}
      <article className="bg-white">
        {/* Category Badge */}
        <div className="max-w-4xl mx-auto px-4 pt-6">
          <Link
            to={`/blog?category=${article.category}`}
            className="inline-block px-3 py-1 bg-primary/10 text-primary text-sm rounded-full mb-4"
          >
            {article.category}
          </Link>
        </div>

        {/* Title */}
        <header className="max-w-4xl mx-auto px-4 py-4">
          <h1 className="text-3xl md:text-4xl font-bold leading-tight mb-4">
            {article.title}
          </h1>

          {/* Author Info */}
          <div className="flex items-center gap-4 mb-6">
            <amp-img
              src={article.author.avatar}
              alt={article.author.name}
              width="48"
              height="48"
              layout="fixed"
              className="rounded-full"
            />
            <div>
              <div className="font-medium">{article.author.name}</div>
              <div className="text-sm text-gray-500">{article.author.bio}</div>
            </div>
          </div>

          {/* Meta Info */}
          <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500 pb-6 border-b">
            <div className="flex items-center gap-1">
              <Calendar className="w-4 h-4" />
              <time dateTime={article.publishedAt}>
                {new Date(article.publishedAt).toLocaleDateString("ar-SA")}
              </time>
            </div>
            <div className="flex items-center gap-1">
              <Clock className="w-4 h-4" />
              <span>{article.readingTime}</span>
            </div>
            <div className="flex items-center gap-1">
              <Eye className="w-4 h-4" />
              <span>{article.views.toLocaleString()} مشاهدة</span>
            </div>
          </div>
        </header>

        {/* Cover Image */}
        <div className="max-w-4xl mx-auto px-4 py-6">
          <amp-img
            src={article.coverImage}
            alt={article.title}
            width="1200"
            height="630"
            layout="responsive"
            className="w-full rounded-lg"
          />
        </div>

        {/* Article Content */}
        <div className="max-w-4xl mx-auto px-4 py-6">
          <div
            className="prose prose-lg max-w-none"
            dangerouslySetInnerHTML={{ __html: article.content }}
          />

          {/* Tags */}
          <div className="flex flex-wrap gap-2 mt-8 pt-8 border-t">
            {article.tags.map((tag) => (
              <Link
                key={tag}
                to={`/blog?tag=${tag}`}
                className="px-3 py-1 bg-gray-100 text-gray-700 text-sm rounded-full hover:bg-gray-200"
              >
                #{tag}
              </Link>
            ))}
          </div>

          {/* Share Buttons */}
          <div className="flex items-center gap-4 mt-8 pt-8 border-t">
            <span className="font-medium">شارك المقال:</span>
            <div className="flex items-center gap-3">
              <a
                href={shareToTwitter}
                className="w-10 h-10 bg-blue-400 text-white rounded-full flex items-center justify-center hover:opacity-90"
              >
                <span className="sr-only">Twitter</span>
                <span>𝕏</span>
              </a>
              <a
                href={shareToFacebook}
                className="w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center hover:opacity-90"
              >
                <span className="sr-only">Facebook</span>
                <span>f</span>
              </a>
              <a
                href={shareToLinkedIn}
                className="w-10 h-10 bg-blue-700 text-white rounded-full flex items-center justify-center hover:opacity-90"
              >
                <span className="sr-only">LinkedIn</span>
                <span>in</span>
              </a>
              <a
                href={shareToWhatsApp}
                className="w-10 h-10 bg-green-500 text-white rounded-full flex items-center justify-center hover:opacity-90"
              >
                <span className="sr-only">WhatsApp</span>
                <span>W</span>
              </a>
            </div>
          </div>

          {/* Author Bio */}
          <div className="bg-gray-50 rounded-lg p-6 mt-8">
            <div className="flex items-start gap-4">
              <amp-img
                src={article.author.avatar}
                alt={article.author.name}
                width="64"
                height="64"
                layout="fixed"
                className="rounded-full"
              />
              <div>
                <div className="font-bold mb-2">كاتب المقال</div>
                <h3 className="font-medium mb-1">{article.author.name}</h3>
                <p className="text-gray-600 text-sm">{article.author.bio}</p>
              </div>
            </div>
          </div>

          {/* CTA */}
          <div className="bg-primary text-white rounded-lg p-6 mt-8 text-center">
            <h3 className="font-bold text-xl mb-2">انضم إلى مجتمع رواد الأعمال</h3>
            <p className="mb-4 opacity-90">سجل الآن واحصل على فرص التواصل مع investors و mentors</p>
            <a
              href="/auth"
              className="inline-block px-6 py-3 bg-white text-primary font-bold rounded-lg hover:bg-gray-100"
            >
              ابدأ مجاناً
            </a>
          </div>
        </div>
      </article>

      {/* Related Articles */}
      {relatedArticles.length > 0 && (
        <section className="bg-gray-50 py-12">
          <div className="max-w-4xl mx-auto px-4">
            <h2 className="text-2xl font-bold mb-6">مقالات ذات صلة</h2>
            <div className="grid md:grid-cols-2 gap-6">
              {relatedArticles.slice(0, 4).map((related) => (
                <a
                  key={related.slug}
                  href={`/blog/${related.slug}`}
                  className="bg-white rounded-lg overflow-hidden shadow-sm hover:shadow-md"
                >
                  <amp-img
                    src={related.thumbnail}
                    alt={related.title}
                    width="400"
                    height="225"
                    layout="responsive"
                    className="w-full"
                  />
                  <div className="p-4">
                    <span className="text-xs text-primary">{related.category}</span>
                    <h3 className="font-bold mt-1 line-clamp-2">{related.title}</h3>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-8">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <Link to="/" className="inline-block mb-4">
            <img
              src={ampConfig.publisherLogo}
              alt={ampConfig.publisherName}
              width="32"
              height="32"
            />
          </Link>
          <div className="flex justify-center gap-6 mb-4 text-sm">
            <Link to="/about">عن المنصة</Link>
            <Link to="/contact">تواصل معنا</Link>
            <Link to="/privacy">الخصوصية</Link>
            <Link to="/terms">الشروط</Link>
          </div>
          <p className="text-sm text-gray-400">
            © {new Date().getFullYear()} {ampConfig.publisherName}. جميع الحقوق محفوظة.
          </p>
          <Link to={pageUrl} className="block mt-4 text-xs text-gray-500">
            عرض النسخة الكاملة ←
          </Link>
        </div>
      </footer>
    </>
  );
};

export default AMPArticlePage;