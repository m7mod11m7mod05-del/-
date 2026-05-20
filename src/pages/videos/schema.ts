/**
 * Video Schema Helpers
 * Schema.org structured data for video content
 */

import { createVideoSchema } from "@/components/seo/SchemaMarkup";

interface VideoItem {
  title: string;
  description: string;
  thumbnailUrl: string;
  duration: string;
  uploadDate: string;
  views?: number;
  author?: string;
}

interface VideoCollectionConfig {
  name: string;
  description: string;
  url: string;
  videos: VideoItem[];
}

export const createVideoCollectionSchema = (config: VideoCollectionConfig) => ({
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  name: config.name,
  description: config.description,
  url: config.url,
  publisher: {
    "@type": "Organization",
    name: "منصة الابتكار",
    url: "https://ibtekar.com",
  },
  mainEntity: {
    "@type": "ItemList",
    numberOfItems: config.videos.length,
    itemListElement: config.videos.map((video, index) => ({
      "@type": "VideoObject",
      name: video.title,
      description: video.description,
      thumbnailUrl: video.thumbnailUrl,
      duration: video.duration,
      uploadDate: video.uploadDate,
      ...(video.views && { interactionCount: `${video.views} views` }),
      author: {
        "@type": "Person",
        name: video.author || "منصة الابتكار",
      },
    })),
  },
});

export const createVideoArticleSchema = (
  video: {
    title: string;
    description: string;
    thumbnailUrl: string;
    duration: string;
    uploadDate: string;
    views: number;
    author: string;
    category?: string;
    tags?: string[];
  },
  publisher: {
    name: string;
    logo?: string;
    url?: string;
  }
) => ({
  "@context": "https://schema.org",
  "@type": ["VideoObject", "MediaObject"],
  name: video.title,
  description: video.description,
  thumbnailUrl: video.thumbnailUrl,
  uploadDate: video.uploadDate,
  duration: video.duration,
  embedUrl: `${publisher.url || "https://ibtekar.com"}/embed/${video.title.toLowerCase().replace(/\s+/g, "-")}`,
  width: 1920,
  height: 1080,
  contentUrl: `${publisher.url || "https://ibtekar.com"}/videos/${video.title.toLowerCase().replace(/\s+/g, "-")}`,
  author: {
    "@type": "Person",
    name: video.author,
  },
  publisher: {
    "@id": publisher.url || "https://ibtekar.com/#organization",
  },
  inLanguage: "ar",
  genre: video.category,
  keywords: video.tags?.join(", "),
});

export default {
  createVideoCollectionSchema,
  createVideoArticleSchema,
};