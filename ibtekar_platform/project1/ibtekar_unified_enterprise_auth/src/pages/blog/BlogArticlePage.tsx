/**
 * Blog Article Page - Individual Blog Post
 * Displays full article content with rich SEO features
 */

import { useParams, Link } from "react-router-dom";
import { Calendar, Clock, Share2, Twitter, Linkedin, Facebook, LinkIcon, Eye, Heart } from "lucide-react";
import { useState } from "react";
import SEOHead from "@/components/seo/SEOHead";
import SiteFooter from "@/components/SiteFooter";

interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  coverImage: string;
  author: {
    name: string;
    avatar: string;
    bio?: string;
  };
  category: string;
  tags: string[];
  publishedAt: string;
  updatedAt?: string;
  readingTime: string;
  views: number;
  likes: number;
  relatedPosts?: Array<{
    slug: string;
    title: string;
    thumbnail: string;
    category: string;
  }>;
}

const samplePost: BlogPost = {
  id: "1",
  slug: "how-to-start-your-startup-in-arab-world",
  title: "كيف تبدأ مشروعك الناشئ في العالم العربي",
  excerpt: "دليل شامل لرواد الأعمال الطموحين الذين يريدون تحويل أفكارهم إلى مشاريع ناجحة في السوق العربي.",
  coverImage: "/blog/startup-guide.jpg",
  author: {
    name: "فريق منصة الابتكار",
    avatar: "/avatars/ibtekar-team.jpg",
    bio: "فريق من المتخصصين في ريادة الأعمال والابتكار",
  },
  category: "ريادة الأعمال",
  tags: ["ريادة", "مشاريع ناشئة", "تمويل", "نجاح", "سوق عربي"],
  publishedAt: "2024-01-15",
  updatedAt: "2024-01-20",
  readingTime: "8 دقائق",
  views: 12500,
  likes: 342,
  content: `
    <h2>مقدمة</h2>
    <p>يعد بدء مشروع ناشئ في العالم العربي فرصة ذهبية للكثير من رواد الأعمال الطموحين. مع نمو السوق العربي واستقرار الاقتصاد الرقمي، أصبحت البيئة أكثر ملاءمة لازدهار المشاريع الناشئة.</p>

    <h2>خطوات البداية</h2>
    <h3>1. تحديد الفكرة</h3>
    <p>أول خطوة في رحلتك هي تحديد فكرة مشروع قوية. يجب أن تكون الفكرة:</p>
    <ul>
      <li>حلال لمشكلة حقيقية</li>
      <li>قابلة للتنفيذ</li>
      <li>لها سوق مستهدف</li>
      <li>مربحة على المدى الطويل</li>
    </ul>

    <h3>2. دراسة السوق</h3>
    <p>قبل البدء في تنفيذ الفكرة، يجب أن تقوم بدراسة سوق شاملة لفهم:</p>
    <ul>
      <li>جمهورك المستهدف</li>
      <li>المنافسين</li>
      <li>حجم السوق</li>
      <li>الفرص والتحديات</li>
    </ul>

    <h3>3. إنشاء نموذج الأعمال</h3>
    <p>استخدم Business Model Canvas لتحديد:</p>
    <ul>
      <li>القيمة المقدمة</li>
      <li>قنوات التوزيع</li>
      <li>مصادر الإيرادات</li>
      <li>تكاليف التشغيل</li>
    </ul>

    <h2>التمويل</h2>
    <p>يعد التمويل من أهم مراحل بدء المشروع. يمكنك الحصول على التمويل من خلال:</p>
    <ul>
      <li>المستثمرين الملائكية (Angel Investors)</li>
      <li>صناديق رأس المال المخاطر (Venture Capital)</li>
      <li>برامج تسريع الأعمال</li>
      <li>الحاضنات ومسرعات الأعمال</li>
      <li>التمويل الذاتي والأسري</li>
    </ul>

    <h2>بناء الفريق</h2>
    <p>فريق قوي هو نصف النجاح. عند بناء فريقك، ابحث عن:</p>
    <ul>
      <li>أشخاص يمتلكون مهارات تكمل مهاراتك</li>
      <li>شركاء ملتزمون بالفكرة</li>
      <li>أشخاص لديهم خبرة في المجال</li>
      <li>فريق يعمل بتفانٍ وان passion</li>
    </ul>

    <h2>التسويق والنمو</h2>
    <p>لجعل مشروعك ناجحاً، يجب أن:</p>
    <ul>
      <li>تبني حضور رقمي قوي</li>
      <li>تستخدم التسويق بالمحتوى</li>
      <li>تستفيد من السوشيال ميديا</li>
      <li>تحسن محركات البحث (SEO)</li>
      <li>تبني علاقات مع العملاء</li>
    </ul>

    <h2>الخلاصة</h2>
    <p>بدء مشروع ناجح يتطلب تخطيطاً دقيقاً، فريقاً قوياً، وتمويلاً كافياً. اتبع هذه الخطوات وستكون على الطريق الصحيح نحو النجاح.</p>
  `,
  relatedPosts: [
    {
      slug: "funding-sources-for-arab-startups",
      title: "مصادر التمويل للمشاريع الناشئة العربية",
      thumbnail: "/blog/funding.jpg",
      category: "التمويل",
    },
    {
      slug: "business-model-canvas-guide",
      title: "دليل Business Model Canvas",
      thumbnail: "/blog/canvas.jpg",
      category: "التخطيط",
    },
    {
      slug: "pitch-deck-essentials",
      title: "عناصر Pitch Deck الناجح",
      thumbnail: "/blog/pitch.jpg",
      category: "العرض",
    },
  ],
};

const BlogArticlePage = () => {
  const { slug } = useParams();
  const [copied, setCopied] = useState(false);
  const [liked, setLiked] = useState(false);

  // In a real app, you'd fetch the post by slug
  const post = samplePost;

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("ar-SA", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const handleShare = (platform: string) => {
    const url = window.location.href;
    const shareUrls: Record<string, string> = {
      twitter: `https://twitter.com/intent/tweet?url=${url}&text=${post.title}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${url}`,
    };
    window.open(shareUrls[platform], "_blank", "width=600,height=400");
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt,
    image: post.coverImage,
    author: {
      "@type": "Person",
      name: post.author.name,
    },
    publisher: {
      "@type": "Organization",
      name: "منصة الابتكار",
      logo: {
        "@type": "ImageObject",
        url: "https://ibtekar.com/logo.png",
      },
    },
    datePublished: post.publishedAt,
    dateModified: post.updatedAt || post.publishedAt,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `https://ibtekar.com/blog/${post.slug}`,
    },
    articleSection: post.category,
    keywords: post.tags.join(", "),
    wordCount: post.content.split(" ").length,
    inLanguage: "ar",
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "الرئيسية",
        item: "https://ibtekar.com/",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "المدونة",
        item: "https://ibtekar.com/blog",
      },
      {
        "@type": "ListItem",
        position: 3,
        name: post.title,
        item: `https://ibtekar.com/blog/${post.slug}`,
      },
    ],
  };

  return (
    <>
      <SEOHead
        title={post.title}
        description={post.excerpt}
        keywords={post.tags}
        type="article"
        image={post.coverImage}
        publishedTime={post.publishedAt}
        modifiedTime={post.updatedAt}
        section={post.category}
        tags={post.tags}
        breadcrumbs={[
          { name: "الرئيسية", url: "/" },
          { name: "المدونة", url: "/blog" },
          { name: post.title, url: `/blog/${post.slug}` },
        ]}
        jsonLd={{ ...articleSchema, ...breadcrumbSchema }}
      />

      {/* Article Header */}
      <header className="bg-gradient-to-b from-primary/5 to-background py-16">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto">
            <Link
              to={`/blog`}
              className="inline-flex items-center text-sm text-muted-foreground hover:text-primary mb-6"
            >
              ← العودة للمدونة
            </Link>

            <div className="mb-6">
              <span className="inline-block px-3 py-1 bg-primary/10 text-primary rounded-full text-sm font-medium">
                {post.category}
              </span>
            </div>

            <h1 className="text-4xl md:text-5xl font-bold mb-6">{post.title}</h1>

            <p className="text-xl text-muted-foreground mb-8">{post.excerpt}</p>

            {/* Author Info */}
            <div className="flex flex-wrap items-center gap-6 text-sm">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-muted overflow-hidden">
                  {post.author.avatar && (
                    <img
                      src={post.author.avatar}
                      alt={post.author.name}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div>
                  <div className="font-medium">{post.author.name}</div>
                  {post.author.bio && (
                    <div className="text-muted-foreground text-xs">{post.author.bio}</div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-4 text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  <span>{formatDate(post.publishedAt)}</span>
                </div>
                <div className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  <span>{post.readingTime}</span>
                </div>
                <div className="flex items-center gap-1">
                  <Eye className="w-4 h-4" />
                  <span>{post.views.toLocaleString()} مشاهدة</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Cover Image */}
      <section className="py-8">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto">
            <div className="aspect-video rounded-xl overflow-hidden bg-muted">
              {post.coverImage && (
                <img
                  src={post.coverImage}
                  alt={post.title}
                  className="w-full h-full object-cover"
                />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Article Content */}
      <article className="py-8">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto">
            {/* Share Buttons */}
            <div className="sticky top-4 z-10 flex items-center gap-2 mb-8 bg-background/95 backdrop-blur-sm p-4 rounded-lg border">
              <span className="text-sm font-medium">مشاركة:</span>
              <button
                onClick={() => handleShare("twitter")}
                className="p-2 hover:bg-muted rounded-full transition-colors"
                title="شارك على تويتر"
              >
                <Twitter className="w-5 h-5" />
              </button>
              <button
                onClick={() => handleShare("linkedin")}
                className="p-2 hover:bg-muted rounded-full transition-colors"
                title="شارك على لينكدإن"
              >
                <Linkedin className="w-5 h-5" />
              </button>
              <button
                onClick={() => handleShare("facebook")}
                className="p-2 hover:bg-muted rounded-full transition-colors"
                title="شارك على فيسبوك"
              >
                <Facebook className="w-5 h-5" />
              </button>
              <button
                onClick={handleCopyLink}
                className="p-2 hover:bg-muted rounded-full transition-colors"
                title="نسخ الرابط"
              >
                <LinkIcon className="w-5 h-5" />
              </button>
              {copied && (
                <span className="text-sm text-green-600">تم النسخ!</span>
              )}
            </div>

            {/* Article Body */}
            <div
              className="prose prose-lg max-w-none prose-headings:text-2xl prose-headings:font-bold prose-p:text-lg prose-li:text-base prose-ul:list-disc prose-ol:list-decimal"
              dangerouslySetInnerHTML={{ __html: post.content }}
            />

            {/* Tags */}
            <div className="mt-12 pt-8 border-t">
              <div className="flex flex-wrap gap-2">
                {post.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-3 py-1 bg-muted rounded-full text-sm"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Author Bio */}
            <div className="mt-12 p-6 bg-muted/50 rounded-lg">
              <div className="flex items-start gap-4">
                <div className="w-16 h-16 rounded-full bg-muted overflow-hidden flex-shrink-0">
                  {post.author.avatar && (
                    <img
                      src={post.author.avatar}
                      alt={post.author.name}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div>
                  <div className="font-bold text-lg mb-2">{post.author.name}</div>
                  {post.author.bio && (
                    <p className="text-muted-foreground">{post.author.bio}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </article>

      {/* Related Posts */}
      {post.relatedPosts && post.relatedPosts.length > 0 && (
        <section className="py-16 bg-muted/50">
          <div className="container mx-auto px-4">
            <h2 className="text-2xl font-bold mb-8">مقالات ذات صلة</h2>
            <div className="grid md:grid-cols-3 gap-8">
              {post.relatedPosts.map((relatedPost) => (
                <Link
                  key={relatedPost.slug}
                  to={`/blog/${relatedPost.slug}`}
                  className="group"
                >
                  <article className="bg-card rounded-lg overflow-hidden border">
                    <div className="aspect-video bg-muted">
                      {relatedPost.thumbnail && (
                        <img
                          src={relatedPost.thumbnail}
                          alt={relatedPost.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      )}
                    </div>
                    <div className="p-4">
                      <span className="text-primary text-sm font-medium">
                        {relatedPost.category}
                      </span>
                      <h3 className="font-bold mt-2 group-hover:text-primary transition-colors">
                        {relatedPost.title}
                      </h3>
                    </div>
                  </article>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <SiteFooter />

      {/* Schema.org JSON-LD */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
    </>
  );
};

export default BlogArticlePage;