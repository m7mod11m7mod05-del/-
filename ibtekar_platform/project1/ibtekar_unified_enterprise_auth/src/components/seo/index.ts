/**
 * SEO Components Index
 * Centralized export for all SEO components
 */

// Main Schema Markup component with all schema types
export {
  default as SchemaMarkup,
  SchemaMarkup,
  createOrganizationSchema,
  createWebSiteSchema,
  createWebPageSchema,
  createLocalBusinessSchema,
  createFAQSchema,
  createArticleSchema,
  createVideoSchema,
  createServiceSchema,
  createEventSchema,
  createCourseSchema,
  createHowToSchema,
  createCollectionPageSchema,
  createBreadcrumbSchema,
  createCompleteSchemaGraph,
  platformFAQSchema,
} from "./SchemaMarkup";

// Types re-export
export type {
  OrganizationSchemaConfig,
  WebSiteSchemaConfig,
  LocalBusinessSchemaConfig,
  FAQSchemaConfig,
  ArticleSchemaConfig,
  VideoSchemaConfig,
  ServiceSchemaConfig,
  EventSchemaConfig,
} from "./SchemaMarkup";

// Open Graph and Social Meta Tags
export { default as OpenGraphTags } from "./OpenGraphTags";

// Structured Data Testing component
export { default as SchemaValidator } from "./SchemaValidator";

// SEO Head component
export { default as SEOHead } from "./SEOHead";

// FAQ Section with Schema
export { default as FAQSection } from "./FAQSection";

// Share Buttons Component
export { default as ShareButtons } from "./ShareButtons";

// Local SEO Component (LocalBusiness schema, Google Business, citations)
export { default as LocalSEO } from "./LocalSEO";
export * from "./LocalSEO";

// Image Optimizer Component (lazy loading, WebP, responsive images)
export { default as ImageOptimizer } from "./ImageOptimizer";
export { useLazyImage, useIntersectionObserver, generateSrcSet, imageOptimization } from "./ImageOptimizer";

// Outreach Templates for Backlinks (guest posting, PR, partnerships)
export * from "./OutreachTemplates";