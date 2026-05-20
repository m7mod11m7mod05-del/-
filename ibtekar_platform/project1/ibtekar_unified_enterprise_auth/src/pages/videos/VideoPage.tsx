/**
 * Video Page - Video Content Hub
 * Displays video content with SEO optimization
 */

import { useState } from "react";
import { Link } from "react-router-dom";
import { Play, Clock, Eye, Calendar, Search, Filter, Share2, Download } from "lucide-react";
import SEOHead from "@/components/seo/SEOHead";
import { createVideoCollectionSchema } from "./schema";

interface Video {
  id: string;
  slug: string;
  title: string;
  description: string;
  thumbnail: string;
  videoUrl: string;
  duration: string;
  views: number;
  likes: number;
  publishedAt: string;
  category: string;
  tags: string[];
  author: {
    name: string;
    avatar: string;
  };
  featured?: boolean;
}

const defaultVideos: Video[] = [
  {
    id: "1",
    slug: "how-to-pitch-investors-arabic",
    title: "كيف تقدم عرضك للمستثمرين - دليل شامل",
    description: "تعلم أسرار العرض الناجح للمستثمرين. نصائح عملية من خبراء ريادة الأعمال.",
    thumbnail: "/videos/pitch-cover.jpg",
    videoUrl: "https://youtube.com/watch?v=example1",
    duration: "15:30",
    views: 25000,
    likes: 1200,
    publishedAt: "2024-01-20",
    category: "العرض والتقديم",
    tags: ["pitch", "investors", "عرض تقديمي", "تمويل"],
    author: { name: "د. أحمد المنصوري", avatar: "/avatars/dr-ahmed.jpg" },
    featured: true,
  },
  {
    id: "2",
    slug: "startup-success-stories-arab-world",
    title: "قصص نجاح مشاريع ناشئة في العالم العربي",
    description: "ناقشنا مشاريع ناجحة من السعودية والإمارات ومصر. الدروس المستفادة.",
    thumbnail: "/videos/success-cover.jpg",
    videoUrl: "https://youtube.com/watch?v=example2",
    duration: "22:45",
    views: 18000,
    likes: 890,
    publishedAt: "2024-01-18",
    category: "قصص نجاح",
    tags: ["success stories", "case studies", "نجاح", "مشاريع"],
    author: { name: "فريق منصة الابتكار", avatar: "/avatars/ibtekar-team.jpg" },
  },
  {
    id: "3",
    slug: "business-model-canvas-tutorial",
    title: "شرح Business Model Canvas بالتفصيل",
    description: "طريقة إنشاء نموذج أعمال قوي باستخدام Canvas. مثال عملي خطوة بخطوة.",
    thumbnail: "/videos/canvas-cover.jpg",
    videoUrl: "https://youtube.com/watch?v=example3",
    duration: "18:20",
    views: 15000,
    likes: 720,
    publishedAt: "2024-01-15",
    category: "التخطيط",
    tags: ["business model", "canvas", "تخطيط", "استراتيجية"],
    author: { name: "سارة الأحمد", avatar: "/avatars/sara.jpg" },
  },
  {
    id: "4",
    slug: "digital-marketing-basics-for-startups",
    title: "أساسيات التسويق الرقمي للمشاريع الناشئة",
    description: "كل ما تحتاج معرفته عن التسويق الرقمي لبدء مشروعك.",
    thumbnail: "/videos/marketing-cover.jpg",
    videoUrl: "https://youtube.com/watch?v=example4",
    duration: "25:00",
    views: 12000,
    likes: 560,
    publishedAt: "2024-01-12",
    category: "التسويق",
    tags: ["digital marketing", "seo", "سوشيال ميديا", "إعلانات"],
    author: { name: "خالد العمري", avatar: "/avatars/khaled.jpg" },
  },
  {
    id: "5",
    slug: "funding-options-for-arab-startups",
    title: "خيارات التمويل للمشاريع العربية",
    description: "استعراض أفضل مصادر التمويل المتاحة في المنطقة العربية.",
    thumbnail: "/videos/funding-cover.jpg",
    videoUrl: "https://youtube.com/watch?v=example5",
    duration: "20:15",
    views: 14000,
    likes: 680,
    publishedAt: "2024-01-10",
    category: "التمويل",
    tags: ["funding", "investment", "تمويل", "مستثمرين"],
    author: { name: "د. أحمد المنصوري", avatar: "/avatars/dr-ahmed.jpg" },
  },
  {
    id: "6",
    slug: "team-building-for-startups",
    title: "بناء فريق قوي لمشروعك الناشئ",
    description: "كيف تجد أفضل الشركاء والموظفين لمشروعك.",
    thumbnail: "/videos/team-cover.jpg",
    videoUrl: "https://youtube.com/watch?v=example6",
    duration: "16:40",
    views: 9500,
    likes: 420,
    publishedAt: "2024-01-08",
    category: "التطوير",
    tags: ["team", "hiring", "فريق", "توظيف"],
    author: { name: "فريق منصة الابتكار", avatar: "/avatars/ibtekar-team.jpg" },
  },
];

const categories = ["الكل", "العرض والتقديم", "قصص نجاح", "التخطيط", "التسويق", "التمويل", "التطوير"];

const VideoPage = ({ videos = defaultVideos }: { videos?: Video[] }) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("الكل");

  const filteredVideos = videos.filter((video) => {
    const matchesSearch =
      video.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      video.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === "الكل" || video.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const featuredVideo = filteredVideos.find((v) => v.featured);
  const regularVideos = filteredVideos.filter((v) => !v.featured);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("ar-SA", { year: "numeric", month: "long", day: "numeric" });
  };

  const videoSchema = createVideoCollectionSchema({
    name: "فيديوهات منصة الابتكار",
    description: "فيديوهات تعليمية ومحتوى مرئي لرواد الأعمال",
    url: "https://ibtekar.com/videos",
    videos: filteredVideos.map((v) => ({
      title: v.title,
      description: v.description,
      thumbnailUrl: v.thumbnail,
      duration: v.duration,
      uploadDate: v.publishedAt,
      views: v.views,
    })),
  });

  return (
    <>
      <SEOHead
        title="فيديوهات منصة الابتكار - محتوى مرئي لرواد الأعمال"
        description="شاهد أفضل الفيديوهات التعليمية والقصص الملهمة لرواد الأعمال والمبتكرين. محتوى عربي متخصص في ريادة الأعمال والتمويل والتسويق."
        keywords={["فيديوهات", "ريادة أعمال", "تعليم", "دروس", "فيديو", "محتوى مرئي"]}
        type="website"
        breadcrumbs={[
          { name: "الرئيسية", url: "/" },
          { name: "الفيديوهات", url: "/videos" },
        ]}
        jsonLd={videoSchema}
      />

      {/* Hero Section */}
      <section className="bg-gradient-to-b from-primary/5 to-background py-16">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-4xl md:text-5xl font-bold mb-4">فيديوهات منصة الابتكار</h1>
            <p className="text-xl text-muted-foreground">
              محتوى مرئي تعليمي وملهم لرواد الأعمال والمبتكرين
            </p>
          </div>
        </div>
      </section>

      {/* Search and Filter */}
      <section className="py-8 border-b">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row gap-4 items-center">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <input
                type="text"
                placeholder="ابحث في الفيديوهات..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
              />
            </div>
            <button
              onClick={() => {}}
              className="flex items-center gap-2 px-4 py-3 border rounded-lg hover:bg-muted"
            >
              <Filter className="w-5 h-5" />
              <span>التصفية</span>
            </button>
          </div>

          {/* Category Filter */}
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
        </div>
      </section>

      {/* Featured Video */}
      {featuredVideo && !searchQuery && selectedCategory === "الكل" && (
        <section className="py-12">
          <div className="container mx-auto px-4">
            <Link to={`/videos/${featuredVideo.slug}`} className="block group">
              <div className="grid md:grid-cols-2 gap-8 items-center">
                <div className="relative aspect-video rounded-lg overflow-hidden bg-muted">
                  {featuredVideo.thumbnail && (
                    <img
                      src={featuredVideo.thumbnail}
                      alt={featuredVideo.title}
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div className="absolute inset-0 flex items-center justify-center bg-black/30 group-hover:bg-black/40 transition-colors">
                    <div className="w-20 h-20 rounded-full bg-primary flex items-center justify-center">
                      <Play className="w-8 h-8 text-primary-foreground ml-1" />
                    </div>
                  </div>
                  <span className="absolute top-4 left-4 px-3 py-1 bg-primary text-primary-foreground text-sm rounded-full">
                    فيديو مميز
                  </span>
                  <span className="absolute bottom-4 right-4 px-2 py-1 bg-black/70 text-white text-sm rounded">
                    {featuredVideo.duration}
                  </span>
                </div>
                <div>
                  <span className="text-primary font-medium">{featuredVideo.category}</span>
                  <h2 className="text-3xl font-bold mt-2 mb-4 group-hover:text-primary transition-colors">
                    {featuredVideo.title}
                  </h2>
                  <p className="text-muted-foreground mb-6">{featuredVideo.description}</p>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Calendar className="w-4 h-4" />
                      <span>{formatDate(featuredVideo.publishedAt)}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Eye className="w-4 h-4" />
                      <span>{featuredVideo.views.toLocaleString()} مشاهدة</span>
                    </div>
                  </div>
                </div>
              </div>
            </Link>
          </div>
        </section>
      )}

      {/* Videos Grid */}
      <section className="py-12">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl font-bold mb-8">أحدث الفيديوهات</h2>

          {filteredVideos.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-muted-foreground">لم يتم العثور على فيديوهات</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {(searchQuery || selectedCategory !== "الكل" ? filteredVideos : regularVideos).map((video) => (
                <Link key={video.id} to={`/videos/${video.slug}`} className="group">
                  <article className="bg-card rounded-lg overflow-hidden border hover:shadow-lg transition-shadow">
                    <div className="relative aspect-video bg-muted">
                      {video.thumbnail && (
                        <img
                          src={video.thumbnail}
                          alt={video.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      )}
                      <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/30 transition-colors">
                        <div className="w-14 h-14 rounded-full bg-primary/90 flex items-center justify-center">
                          <Play className="w-6 h-6 text-primary-foreground ml-0.5" />
                        </div>
                      </div>
                      <span className="absolute bottom-2 right-2 px-2 py-1 bg-black/70 text-white text-xs rounded">
                        {video.duration}
                      </span>
                    </div>
                    <div className="p-4">
                      <span className="text-primary font-medium text-sm">{video.category}</span>
                      <h3 className="text-lg font-bold mt-2 mb-2 group-hover:text-primary transition-colors line-clamp-2">
                        {video.title}
                      </h3>
                      <p className="text-muted-foreground text-sm line-clamp-2 mb-3">
                        {video.description}
                      </p>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>{video.author.name}</span>
                        <div className="flex items-center gap-3">
                          <span className="flex items-center gap-1">
                            <Eye className="w-3 h-3" />
                            {video.views.toLocaleString()}
                          </span>
                          <span className="flex items-center gap-1">
                            <span>❤️</span>
                            {video.likes.toLocaleString()}
                          </span>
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

      {/* Subscribe CTA */}
      <section className="py-16 bg-muted/50">
        <div className="container mx-auto px-4">
          <div className="max-w-2xl mx-auto text-center">
            <h2 className="text-2xl font-bold mb-4">اشترك في قناتنا على يوتيوب</h2>
            <p className="text-muted-foreground mb-6">
              فعّل جرس الإشعارات للحصول على أحدث الفيديوهات والمحتوى التعليمي
            </p>
            <a
              href="https://youtube.com/@ibtekar"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
            >
              <Play className="w-5 h-5" />
              اشترك الآن
            </a>
          </div>
        </div>
      </section>

      {/* Video Schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(videoSchema) }}
      />
    </>
  );
};

export default VideoPage;