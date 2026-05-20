/**
 * Blog Schema Helpers
 * Schema.org structured data for blog posts
 */

import { createArticleSchema, createBreadcrumbSchema } from "@/components/seo/SchemaMarkup";

interface BlogPost {
  title: string;
  description: string;
  url: string;
  image?: string;
  datePublished: string;
  author: string;
  category?: string;
  tags?: string[];
}

interface BlogListingConfig {
  name: string;
  description: string;
  url: string;
  posts: BlogPost[];
}

export const createBlogListingSchema = (config: BlogListingConfig) => ({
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
  about: {
    "@type": "Thing",
    name: "ريادة الأعمال",
    description: "مقالات ومحتوى تعليمي لرواد الأعمال",
  },
  mainEntity: {
    "@type": "ItemList",
    numberOfItems: config.posts.length,
    itemListElement: config.posts.map((post, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: post.url,
      name: post.title,
      description: post.description,
      image: post.image,
      datePublished: post.datePublished,
      author: {
        "@type": "Person",
        name: post.author,
      },
    })),
  },
});

export const createBlogPostSchema = (
  post: {
    title: string;
    description: string;
    url: string;
    image?: string;
    datePublished: string;
    dateModified?: string;
    author: string;
    category?: string;
    tags?: string[];
    readingTime?: string;
    wordCount?: number;
  },
  publisher: {
    name: string;
    logo?: string;
    url?: string;
  }
) => ({
  "@context": "https://schema.org",
  "@type": ["Article", "TechArticle", "BlogPosting"],
  headline: post.title,
  description: post.description,
  url: post.url,
  ...(post.image && { image: post.image }),
  author: {
    "@type": "Person",
    name: post.author,
  },
  publisher: {
    "@id": publisher.url || "https://ibtekar.com/#organization",
  },
  datePublished: post.datePublished,
  ...(post.dateModified && { dateModified: post.dateModified }),
  inLanguage: "ar",
  articleSection: post.category,
  keywords: post.tags?.join(", "),
  ...(post.readingTime && { timeRequired: post.readingTime }),
  ...(post.wordCount && { wordCount: post.wordCount }),
  mainEntityOfPage: {
    "@type": "WebPage",
    "@id": post.url,
  },
});

export const createBreadcrumbSchemaForBlog = (
  baseUrl: string,
  items: Array<{ name: string; url: string }>
) => createBreadcrumbSchema(items, baseUrl);

export const createFAQSchemaForBlog = (
  questions: Array<{ question: string; answer: string }>
) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: questions.map((qa) => ({
    "@type": "Question",
    name: qa.question,
    acceptedAnswer: {
      "@type": "Answer",
      text: qa.answer,
    },
  })),
});

export default {
  createBlogListingSchema,
  createBlogPostSchema,
  createBreadcrumbSchemaForBlog,
  createFAQSchemaForBlog,
};