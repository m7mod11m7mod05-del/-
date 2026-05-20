/**
 * AMP Configuration & Utilities
 * Accelerated Mobile Pages support for faster page loads and better SEO
 */

export interface AMPConfig {
  enabled: boolean;
  googleAnalyticsId?: string;
  defaultImage: string;
  canonicalUrl: string;
  publisherLogo: string;
  publisherName: string;
  ampUrlPrefix: string;
}

// Platform AMP configuration
export const ampConfig: AMPConfig = {
  enabled: true,
  googleAnalyticsId: "UA-XXXXXXXXX-X", // Replace with actual GA ID
  defaultImage: "/images/amp-default.jpg",
  canonicalUrl: "https://ibtekar.com",
  publisherLogo: "/images/logo-amp.png",
  publisherName: "منصة الابتكار",
  ampUrlPrefix: "/amp",
};

// AMP validation rules
export const ampValidationRules = {
  // Required AMP components
  requiredComponents: [
    "<script async src='https://cdn.ampproject.org/v0.js'></script>",
    "<script async custom-element='amp-story' src='https://cdn.ampproject.org/v0.js'></script>",
  ],

  // Forbidden elements (not allowed in AMP)
  forbiddenTags: [
    "form",
    "input",
    "textarea",
    "select",
    "button",
    "frame",
    "frameset",
    "object",
    "embed",
    "applet",
  ],

  // Required meta tags for AMP
  requiredMeta: [
    "charset=utf-8",
    "viewport",
    "amp-script src",
    "amp-analytics",
    "amp-boilerplate",
  ],

  // Image requirements
  imageRules: {
    maxWidth: 1200,
    maxHeight: 1200,
    minWidth: 320,
    minHeight: 320,
    formats: ["webp", "png", "jpg", "gif"],
  },

  // Layout requirements
  layoutRules: {
    allowedLayouts: ["nodisplay", "fixed", "responsive", "fill", "flex-item", "intrinsic"],
    forbiddenLayouts: ["fixed-height", "container"],
  },
};

// AMP-compatible components mapping
export const ampComponentMapping: Record<string, string> = {
  img: "amp-img",
  video: "amp-video",
  audio: "amp-audio",
  iframe: "amp-iframe",
  img: "amp-img",
  video: "amp-video",
  analytics: "amp-analytics",
  sidebar: "amp-sidebar",
  accordion: "amp-accordion",
  carousel: "amp-carousel",
  lightbox: "amp-lightbox",
  socialShare: "amp-social-share",
  form: "amp-form",
  subscriptions: "amp-subscriptions",
  subscription: "amp-subscription",
  list: "amp-list",
  binder: "amp-bind",
  state: "amp-state",
  installer: "amp-install-serviceworker",
};

// Convert regular HTML to AMP-compatible HTML
export const convertToAmpHTML = (html: string): string => {
  let ampHtml = html;

  // Replace forbidden tags with comments
  ampValidationRules.forbiddenTags.forEach(tag => {
    const regex = new RegExp(`<${tag}[^>]*>.*?</${tag}>`, "gi");
    ampHtml = ampHtml.replace(regex, `<!-- ${tag} removed for AMP -->`);
  });

  // Replace components with AMP equivalents
  Object.entries(ampComponentMapping).forEach(([original, amp]) => {
    const regex = new RegExp(`<${original}`, "gi");
    ampHtml = ampHtml.replace(regex, `<${amp}`);
  });

  return ampHtml;
};

// Generate AMP boilerplate
export const generateAmpBoilerplate = () => `
<!-- AMP Boilerplate - Required for AMP pages -->
<style amp-boilerplate>body{-webkit-animation:-amp-start 8s steps(1,end) 0s 1 normal both;-moz-animation:-amp-start 8s steps(1,end) 0s 1 normal both;-ms-animation:-amp-start 8s steps(1,end) 0s 1 normal both;animation:-amp-start 8s steps(1,end) 0s 1 normal both}@-webkit-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-moz-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-ms-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-o-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}</style>
<noscript><style amp-boilerplate>body{-webkit-animation:none;-moz-animation:none;-ms-animation:none;animation:none}</style></noscript>
`;

// Generate AMP script tags
export const generateAmpScripts = (components: string[] = []) => `
<script async src="https://cdn.ampproject.org/v0.js"></script>
${components.map(comp => `<script async custom-element="${comp}" src="https://cdn.ampproject.org/${comp}-0.1.js"></script>`).join('\n')}
`;

// Validate AMP page
export const validateAmpPage = (html: string): { valid: boolean; errors: string[] } => {
  const errors: string[] = [];

  // Check for boilerplate
  if (!html.includes("amp-boilerplate")) {
    errors.push("Missing AMP boilerplate");
  }

  // Check for charset
  if (!html.includes('charset="utf-8"') && !html.includes("charset=utf-8")) {
    errors.push("Missing charset declaration");
  }

  // Check for viewport
  if (!html.includes("viewport")) {
    errors.push("Missing viewport meta tag");
  }

  // Check for AMP runtime
  if (!html.includes("ampproject.org/v0.js")) {
    errors.push("Missing AMP runtime script");
  }

  // Check for forbidden elements
  ampValidationRules.forbiddenTags.forEach(tag => {
    if (html.includes(`<${tag}`)) {
      errors.push(`Forbidden tag found: <${tag}>`);
    }
  });

  return {
    valid: errors.length === 0,
    errors,
  };
};

// Create AMP link for a page
export const createAmpLink = (canonicalUrl: string, slug: string): string => {
  return `${ampConfig.ampUrlPrefix}/${slug}`;
};

// Add AMP to existing page (rel link)
export const addAmpLinkTag = (canonicalUrl: string): string => {
  const ampUrl = canonicalUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');
  return `<link rel="amphtml" href="https://${ampUrl}/amp${canonicalUrl}">`;
};

// Export default config
export default ampConfig;