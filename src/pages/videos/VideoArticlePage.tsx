/**
 * Video Article Page - Individual Video
 * Video player with full SEO optimization
 */

import { useParams, Link } from "react-router-dom";
import { Calendar, Eye, Share2, Download, Play, Clock } from "lucide-react";
import { useState } from "react";
import SEOHead from "@/components/seo/SEOHead";
import SiteFooter from "@/components/SiteFooter";
import { createVideoSchema } from "@/components/seo/SchemaMarkup";

interface Video {
  id: string;
  slug: string;
  title: string;
  description: string;
  thumbnail: string;
  videoUrl: string;
  embedUrl?: string;
  duration: string;
  views: number;
  likes: number;
  publishedAt: string;
  updatedAt?: string;
  category: string;
  tags: string[];
  author: {
    name: string;
    avatar: string;
  };
  transcript?: string;
  relatedVideos?: Array<{
    slug: string;
    title: string;
    thumbnail: string;
    duration: string;
    category: string;
  }>;
}

const sampleVideo: Video = {
  id: "1",
  slug: "how-to-pitch-investors-arabic",
  title: "كيف تقدم عرضك للمستثمرين - دليل شامل",
  description: "تعلم أسرار العرض الناجح للمستثمرين. نصائح عملية من خبراء ريادة الأعمال حول كيفية بناء pitch deck قوي وكيفية تقديمه بشكل احترافي.",
  thumbnail: "/videos/pitch-cover.jpg",
  videoUrl: "https://youtube.com/watch?v=example1",
  embedUrl: "https://www.youtube.com/embed/example1",
  duration: "15:30",
  views: 25000,
  likes: 1200,
  publishedAt: "2024-01-20",
  updatedAt: "2024-01-25",
  category: "العرض والتقديم",
  tags: ["pitch", "investors", "عرض تقديمي", "تمويل", "venture capital"],
  author: { name: "د. أحمد المنصوري", avatar: "/avatars/dr-ahmed.jpg" },
  transcript: "مرحباً، في هذا الفيديو سنتعلم كيفية تقديم عرض ناجح للمستثمرين...",
  relatedVideos: [
    {
      slug: "business-model-canvas-tutorial",
      title: "شرح Business Model Canvas بالتفصيل",
      thumbnail: "/videos/canvas-cover.jpg",
      duration: "18:20",
      category: "التخطيط",
    },
    {
      slug: "funding-options-for-arab-startups",
      title: "خيارات التمويل للمشاريع العربية",
      thumbnail: "/videos/funding-cover.jpg",
      duration: "20:15",
      category: "التمويل",
    },
    {
      slug: "startup-success-stories-arab-world",
      title: "قصص نجاح مشاريع ناشئة في العالم العربي",
      thumbnail: "/videos/success-cover.jpg",
      duration: "22:45",
      category: "قصص نجاح",
    },
  ],
};

const VideoArticlePage = () => {
  const { slug } = useParams();
  const [isPlaying, setIsPlaying] = useState(false);

  const video = sampleVideo;

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("ar-SA", { year: "numeric", month: "long", day: "numeric" });
  };

  const handleShare = (platform: string) => {
    const url = window.location.href;
    const shareUrls: Record<string, string> = {
      twitter: `https://twitter.com/intent/tweet?url=${url}&text=${video.title}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${url}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
    };
    window.open(shareUrls[platform], "_blank", "width=600,height=400");
  };

  // Video Schema
  const videoSchema = createVideoSchema({
    name: video.title,
    description: video.description,
    thumbnailUrl: video.thumbnail,
    uploadDate: video.publishedAt,
    duration: video.duration,
    contentUrl: video.videoUrl,
    embedUrl: video.embedUrl || "",
    authorName: video.author.name,
  });

  // Breadcrumb Schema
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "الرئيسية", item: "https://ibtekar.com/" },
      { "@type": "ListItem", position: 2, name: "الفيديوهات", item: "https://ibtekar.com/videos" },
      { "@type": "ListItem", position: 3, name: video.title, item: `https://ibtekar.com/videos/${video.slug}` },
    ],
  };

  return (
    <>
      <SEOHead
        title={video.title}
        description={video.description}
        keywords={video.tags}
        type="video"
        image={video.thumbnail}
        publishedTime={video.publishedAt}
        section={video.category}
        tags={video.tags}
        breadcrumbs={[
          { name: "الرئيسية", url: "/" },
          { name: "الفيديوهات", url: "/videos" },
          { name: video.title, url: `/videos/${video.slug}` },
        ]}
      />

      {/* Video Header */}
      <header className="bg-gradient-to-b from-primary/5 to-background py-12">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto">
            <Link to="/videos" className="inline-flex items-center text-sm text-muted-foreground hover:text-primary mb-6">
              ← العودة للفيديوهات
            </Link>

            <div className="mb-6">
              <span className="inline-block px-3 py-1 bg-primary/10 text-primary rounded-full text-sm font-medium">
                {video.category}
              </span>
            </div>

            <h1 className="text-3xl md:text-4xl font-bold mb-4">{video.title}</h1>

            <p className="text-xl text-muted-foreground mb-6">{video.description}</p>

            {/* Video Meta */}
            <div className="flex flex-wrap items-center gap-6 text-sm">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-muted overflow-hidden">
                  {video.author.avatar && (
                    <img src={video.author.avatar} alt={video.author.name} className="w-full h-full object-cover" />
                  )}
                </div>
                <span className="font-medium">{video.author.name}</span>
              </div>

              <div className="flex items-center gap-4 text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  <span>{formatDate(video.publishedAt)}</span>
                </div>
                <div className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  <span>{video.duration}</span>
                </div>
                <div className="flex items-center gap-1">
                  <Eye className="w-4 h-4" />
                  <span>{video.views.toLocaleString()} مشاهدة</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Video Player */}
      <section className="py-8">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto">
            <div className="aspect-video rounded-xl overflow-hidden bg-black relative">
              {isPlaying && video.embedUrl ? (
                <iframe
                  src={`${video.embedUrl}?autoplay=1`}
                  title={video.title}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <>
                  <img src={video.thumbnail} alt={video.title} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                    <button
                      onClick={() => setIsPlaying(true)}
                      className="w-20 h-20 rounded-full bg-primary hover:bg-primary/90 flex items-center justify-center transition-transform hover:scale-110"
                    >
                      <Play className="w-8 h-8 text-primary-foreground ml-1" />
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Video Actions */}
            <div className="flex items-center justify-between mt-6">
              <div className="flex items-center gap-2">
                <button className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 flex items-center gap-2">
                  <span>👍</span>
                  <span>{video.likes.toLocaleString()}</span>
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => handleShare("twitter")} className="p-2 hover:bg-muted rounded-full">
                  <span>𝕏</span>
                </button>
                <button onClick={() => handleShare("facebook")} className="p-2 hover:bg-muted rounded-full">
                  <span>f</span>
                </button>
                <button onClick={() => handleShare("linkedin")} className="p-2 hover:bg-muted rounded-full">
                  <span>in</span>
                </button>
                <button className="p-2 hover:bg-muted rounded-full flex items-center gap-1">
                  <Download className="w-4 h-4" />
                  <span>تحميل</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Video Content */}
      <section className="py-8">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto">
            {/* Tags */}
            <div className="flex flex-wrap gap-2 mb-8">
              {video.tags.map((tag) => (
                <span key={tag} className="px-3 py-1 bg-muted rounded-full text-sm">
                  #{tag}
                </span>
              ))}
            </div>

            {/* Transcript */}
            {video.transcript && (
              <div className="mt-8 p-6 bg-muted/50 rounded-lg">
                <h2 className="text-xl font-bold mb-4">نص الفيديو</h2>
                <p className="text-muted-foreground leading-relaxed">{video.transcript}</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Related Videos */}
      {video.relatedVideos && video.relatedVideos.length > 0 && (
        <section className="py-16 bg-muted/50">
          <div className="container mx-auto px-4">
            <h2 className="text-2xl font-bold mb-8">فيديوهات مشابهة</h2>
            <div className="grid md:grid-cols-3 gap-8">
              {video.relatedVideos.map((related) => (
                <Link key={related.slug} to={`/videos/${related.slug}`} className="group">
                  <article className="bg-card rounded-lg overflow-hidden border">
                    <div className="relative aspect-video bg-muted">
                      {related.thumbnail && (
                        <img src={related.thumbnail} alt={related.title} className="w-full h-full object-cover" />
                      )}
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-12 h-12 rounded-full bg-primary/90 flex items-center justify-center">
                          <Play className="w-5 h-5 text-primary-foreground ml-0.5" />
                        </div>
                      </div>
                      <span className="absolute bottom-2 right-2 px-2 py-1 bg-black/70 text-white text-xs rounded">
                        {related.duration}
                      </span>
                    </div>
                    <div className="p-4">
                      <span className="text-primary text-sm font-medium">{related.category}</span>
                      <h3 className="font-bold mt-2 group-hover:text-primary transition-colors line-clamp-2">
                        {related.title}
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

      {/* Video Schema */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(videoSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
    </>
  );
};

export default VideoArticlePage;