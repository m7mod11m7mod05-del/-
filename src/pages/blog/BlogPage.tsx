/**
 * Blog Page - Main Blog Listing Page
 * Displays all blog articles with filtering and search
 */

import { useState } from "react";
import { Link } from "react-router-dom";
import { Search, Calendar, Clock, ChevronRight, Filter, X } from "lucide-react";
import SEOHead from "@/components/seo/SEOHead";
import { createBlogListingSchema } from "./schema";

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
  readingTime: string;
  featured?: boolean;
  views: number;
  likes: number;
}

interface BlogPageProps {
  posts?: BlogPost[];
}

const defaultPosts: BlogPost[] = [
  {
    id: "1",
    slug: "how-to-start-your-startup-in-arab-world",
    title: "كيف تبدأ مشروعك الناشئ في العالم العربي",
    excerpt: "دليل شامل لرواد الأعمال الطموحين الذين يريدون تحويل أفكارهم إلى مشاريع ناجحة في السوق العربي.",
    content: "",
    coverImage: "/blog/startup-guide.jpg",
    author: {
      name: "فريق منصة الابتكار",
      avatar: "/avatars/ibtekar-team.jpg",
    },
    category: "ريادة الأعمال",
    tags: ["ريادة", "مشاريع ناشئة", "تمويل", "نجاح"],
    publishedAt: "2024-01-15",
    readingTime: "8 دقائق",
    featured: true,
    views: 12500,
    likes: 342,
  },
  {
    id: "2",
    slug: "funding-sources-for-arab-startups",
    title: "مصادر التمويل للمشاريع الناشئة العربية",
    excerpt: "استكشف أفضل مصادر التمويل المتاحة لرواد الأعمال في المنطقة العربية، من المستثمرين الملائكية إلى صناديق venture capital.",
    content: "",
    coverImage: "/blog/funding.jpg",
    author: {
      name: "د. أحمد المنصوري",
      avatar: "/avatars/dr-ahmed.jpg",
      bio: "خبير في تمويل المشاريع الناشئة",
    },
    category: "التمويل",
    tags: ["تمويل", "استثمار", "مستثمرين ملائكية", "venture capital"],
    publishedAt: "2024-01-10",
    readingTime: "12 دقيقة",
    views: 8900,
    likes: 256,
  },
  {
    id: "3",
    slug: "digital-marketing-for-startups",
    title: "التسويق الرقمي للمشاريع الناشئة",
    excerpt: "استراتيجيات التسويق الرقمي الفعالة التي يمكن أن تساعد مشروعك على النمو والوصول إلى جمهور أوسع.",
    content: "",
    coverImage: "/blog/marketing.jpg",
    author: {
      name: "سارة الأحمد",
      avatar: "/avatars/sara.jpg",
      bio: "متخصصة في التسويق الرقمي",
    },
    category: "التسويق",
    tags: ["تسويق رقمي", "SEO", "سوشيال ميديا", "إعلانات"],
    publishedAt: "2024-01-05",
    readingTime: "10 دقائق",
    views: 7200,
    likes: 189,
  },
  {
    id: "4",
    slug: "mentorship-importance-for-founders",
    title: "أهمية Mentorship لرواد الأعمال",
    excerpt: "كيف يمكن لل Mentor المناسب أن يغير مسار مشروعك ويوجهك نحو النجاح.",
    content: "",
    coverImage: "/blog/mentorship.jpg",
    author: {
      name: "خالد العمري",
      avatar: "/avatars/khaled.jpg",
      bio: "مؤسس ومستثمر",
    },
    category: "التطوير",
    tags: ["mentor", "تطوير", "نمو", "نجاح"],
    publishedAt: "2024-01-01",
    readingTime: "6 دقائق",
    views: 5400,
    likes: 145,
  },
  {
    id: "5",
    slug: "business-model-canvas-guide",
    title: "دليل Business Model Canvas",
    excerpt: "تعلم كيفية إنشاء نموذج أعمال قوي يساعدك على فهم مشروعك وتحديد نقاط القوة والضعف.",
    content: "",
    coverImage: "/blog/canvas.jpg",
    author: {
      name: "فريق منصة الابتكار",
      avatar: "/avatars/ibtekar-team.jpg",
    },
    category: "التخطيط",
    tags: ["business model", "canvas", "تخطيط", "استراتيجية"],
    publishedAt: "2023-12-28",
    readingTime: "15 دقيقة",
    views: 9800,
    likes: 278,
  },
  {
    id: "6",
    slug: "pitch-deck-essentials",
    title: "عناصر Pitch Deck الناجح",
    excerpt: "كل ما تحتاج معرفته لإنشاء عرض تقديمي جذاب للمستثمرين.",
    content: "",
    coverImage: "/blog/pitch.jpg",
    author: {
      name: "د. أحمد المنصوري",
      avatar: "/avatars/dr-ahmed.jpg",
    },
    category: "العرض",
    tags: ["pitch", "عرض تقديمي", "مستثمرين", "تمويل"],
    publishedAt: "2023-12-25",
    readingTime: "9 دقائق",
    views: 11200,
    likes: 312,
  },
];

const categories = ["الكل", "ريادة الأعمال", "التمويل", "التسويق", "التطوير", "التخطيط", "العرض"];

const BlogPage = ({ posts = defaultPosts }: BlogPageProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("الكل");
  const [showFilters, setShowFilters] = useState(false);

  const filteredPosts = posts.filter((post) => {
    const matchesSearch =
      post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.excerpt.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === "الكل" || post.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const featuredPost = filteredPosts.find((post) => post.featured);
  const regularPosts = filteredPosts.filter((post) => !post.featured);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("ar-SA", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const blogSchema = createBlogListingSchema({
    name: "مدونة منصة الابتكار",
    description: "مقالات ومحتوى تعليمي لرواد الأعمال والمبتكرين في العالم العربي",
    url: "https://ibtekar.com/blog",
    posts: filteredPosts.map((post) => ({
      title: post.title,
      description: post.excerpt,
      url: `https://ibtekar.com/blog/${post.slug}`,
      image: post.coverImage,
      datePublished: post.publishedAt,
      author: post.author.name,
    })),
  });

  return (
    <>
      <SEOHead
        title="مدونة منصة الابتكار - مقالات ومحتوى لرواد الأعمال"
        description="مدونة منصة الابتكار تقدم مقالات ومحتوى تعليمي حول ريادة الأعمال والتمويل والتسويق للمشاريع الناشئة في العالم العربي."
        keywords={["مدونة", "مقالات", "ريادة أعمال", "تمويل", "تسويق", "مشاريع ناشئة"]}
        type="website"
        breadcrumbs={[
          { name: "الرئيسية", url: "/" },
          { name: "المدونة", url: "/blog" },
        ]}
        jsonLd={blogSchema}
      />

      {/* Hero Section */}
      <section className="bg-gradient-to-b from-primary/5 to-background py-16">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-4xl md:text-5xl font-bold mb-4">مدونة منصة الابتكار</h1>
            <p className="text-xl text-muted-foreground">
              مقالات ومحتوى تعليمي لرواد الأعمال والمبتكرين
            </p>
          </div>
        </div>
      </section>

      {/* Search and Filter */}
      <section className="py-8 border-b">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row gap-4 items-center">
            {/* Search */}
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <input
                type="text"
                placeholder="ابحث في المدونة..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
              />
            </div>

            {/* Filter Toggle */}
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="flex items-center gap-2 px-4 py-3 border rounded-lg hover:bg-muted"
            >
              <Filter className="w-5 h-5" />
              <span>التصفية</span>
            </button>
          </div>

          {/* Category Filter */}
          {showFilters && (
            <div className="mt-4 flex flex-wrap gap-2">
              {categories.map((category) => (
                <button
                  key={category}
                  onClick={() => setSelectedCategory(category)}
                  className={`px-4 py-2 rounded-full transition-colors ${
                    selectedCategory === category
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted hover:bg-muted/80"
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Featured Post */}
      {featuredPost && !searchQuery && selectedCategory === "الكل" && (
        <section className="py-12">
          <div className="container mx-auto px-4">
            <Link
              to={`/blog/${featuredPost.slug}`}
              className="block group"
            >
              <div className="grid md:grid-cols-2 gap-8 items-center">
                <div className="relative aspect-video rounded-lg overflow-hidden bg-muted">
                  {featuredPost.coverImage && (
                    <img
                      src={featuredPost.coverImage}
                      alt={featuredPost.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  )}
                  <span className="absolute top-4 left-4 px-3 py-1 bg-primary text-primary-foreground text-sm rounded-full">
                    مقال مميز
                  </span>
                </div>
                <div>
                  <span className="text-primary font-medium">{featuredPost.category}</span>
                  <h2 className="text-3xl font-bold mt-2 mb-4 group-hover:text-primary transition-colors">
                    {featuredPost.title}
                  </h2>
                  <p className="text-muted-foreground mb-6">{featuredPost.excerpt}</p>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <span>{featuredPost.author.name}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Calendar className="w-4 h-4" />
                      <span>{formatDate(featuredPost.publishedAt)}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      <span>{featuredPost.readingTime}</span>
                    </div>
                  </div>
                </div>
              </div>
            </Link>
          </div>
        </section>
      )}

      {/* Posts Grid */}
      <section className="py-12">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl font-bold mb-8">أحدث المقالات</h2>

          {filteredPosts.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-muted-foreground">لم يتم العثور على مقالات</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {(searchQuery || selectedCategory !== "الكل" ? filteredPosts : regularPosts).map((post) => (
                <Link
                  key={post.id}
                  to={`/blog/${post.slug}`}
                  className="group block"
                >
                  <article className="bg-card rounded-lg overflow-hidden border hover:shadow-lg transition-shadow">
                    <div className="relative aspect-video bg-muted">
                      {post.coverImage && (
                        <img
                          src={post.coverImage}
                          alt={post.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      )}
                    </div>
                    <div className="p-6">
                      <span className="text-primary font-medium text-sm">{post.category}</span>
                      <h3 className="text-xl font-bold mt-2 mb-3 group-hover:text-primary transition-colors">
                        {post.title}
                      </h3>
                      <p className="text-muted-foreground text-sm mb-4 line-clamp-2">
                        {post.excerpt}
                      </p>
                      <div className="flex items-center justify-between text-sm text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          <span>{formatDate(post.publishedAt)}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Clock className="w-4 h-4" />
                          <span>{post.readingTime}</span>
                        </div>
                      </div>
                    </div>
                  </article>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Newsletter */}
      <section className="py-16 bg-muted/50">
        <div className="container mx-auto px-4">
          <div className="max-w-2xl mx-auto text-center">
            <h2 className="text-2xl font-bold mb-4">اشترك في نشرتنا البريدية</h2>
            <p className="text-muted-foreground mb-6">
              احصل على أحدث المقالات والنصائح مباشرة في بريدك الإلكتروني
            </p>
            <form className="flex flex-col sm:flex-row gap-4">
              <input
                type="email"
                placeholder="بريدك الإلكتروني"
                className="flex-1 px-4 py-3 border rounded-lg"
              />
              <button
                type="submit"
                className="px-6 py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
              >
                اشترك
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Schema.org JSON-LD */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(blogSchema) }}
      />
    </>
  );
};

export default BlogPage;