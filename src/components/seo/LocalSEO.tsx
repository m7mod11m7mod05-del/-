/**
 * Local SEO Utilities
 * LocalBusiness Schema, Maps Integration, and Local Citations
 */

import { createLocalBusinessSchema } from "./SchemaMarkup";

export interface LocalBusinessConfig {
  name: string;
  description: string;
  url: string;
  image?: string;
  telephone?: string;
  email?: string;
  address: {
    streetAddress: string;
    addressLocality: string;
    addressRegion?: string;
    postalCode?: string;
    addressCountry: string;
  };
  geo?: {
    latitude: number;
    longitude: number;
  };
  openingHours?: string[];
  priceRange?: string;
  servesCuisine?: string[];
  aggregateRating?: {
    ratingValue: number;
    reviewCount: number;
  };
}

// Default local business config for Ibtekar Platform
export const ibtekarLocalBusinessSchema = createLocalBusinessSchema({
  name: "منصة الابتكار - Innovation Platform",
  description: "منصة عربية متكاملة لرواد الأعمال والمبتكرين. نساعد رواد الأعمال على تحويل أفكارهم إلى مشاريع ناجحة من خلال ربطهم بالمستثمرين والmentors والموارد اللازمة.",
  url: "https://ibtekar.com",
  image: "https://ibtekar.com/og-image.jpg",
  telephone: "+966XXXXXXXXX",
  email: "contact@ibtekar.com",
  address: {
    streetAddress: "الرياض، حي العليا",
    addressLocality: "الرياض",
    addressRegion: "منطقة الرياض",
    postalCode: "11564",
    addressCountry: "SA",
  },
  geo: {
    latitude: 24.7136,
    longitude: 46.6753,
  },
  openingHours: [
    "Monday-Friday 09:00-18:00",
    "Saturday 10:00-14:00",
  ],
  priceRange: "$$",
  aggregateRating: {
    ratingValue: 4.8,
    reviewCount: 245,
  },
});

// Local citations directories for Arab world
export const localCitations = [
  {
    name: "Google Business Profile",
    url: "https://business.google.com",
    importance: "critical" as const,
    instructions: "Create and verify your Google Business Profile with complete business information",
  },
  {
    name: "Facebook Business",
    url: "https://business.facebook.com",
    importance: "high" as const,
    instructions: "Create a Facebook Business page with NAP consistency",
  },
  {
    name: "LinkedIn Company",
    url: "https://linkedin.com/company",
    importance: "high" as const,
    instructions: "Create a LinkedIn Company page with detailed description",
  },
  {
    name: "Yelp",
    url: "https://business.yelp.com",
    importance: "medium" as const,
    instructions: "List your business with accurate contact information",
  },
  {
    name: "FourSquare",
    url: "https://business.foursquare.com",
    importance: "medium" as const,
    instructions: "Create venue listing for local discovery",
  },
  {
    name: "Bing Places",
    url: "https://bing.com/webmasters/places",
    importance: "medium" as const,
    instructions: "Import or create Bing listing for Microsoft search",
  },
];

// Arab-specific directories
export const arabDirectories = [
  { name: "Bayt.com", url: "https://www.bayt.com" },
  { name: "akhbareya.com", url: "https://akhbareya.com" },
  { name: "wafacover.com", url: "https://wafacover.com" },
  { name: "arabic Vallée", url: "https://vallee.com" },
];

// Structured Data for LocalBusiness
export const createLocalSEOData = (config?: Partial<LocalBusinessConfig>) => {
  return {
    "@context": "https://schema.org",
    "@graph": [
      ibtekarLocalBusinessSchema,
      {
        "@type": "WebPage",
        "@id": "https://ibtekar.com/contact#webpage",
        url: "https://ibtekar.com/contact",
        name: "تواصل معنا - منصة الابتكار",
        description: "تواصل مع فريق منصة الابتكار لأي استفسارات أو طلبات شراكة",
        inLanguage: "ar",
        isPartOf: {
          "@id": "https://ibtekar.com/#website",
        },
        about: {
          "@type": "Organization",
          "@id": "https://ibtekar.com/#organization",
        },
      },
    ],
  };
};

// Google Maps embed configuration
export const googleMapsConfig = {
  apiKey: process.env.GOOGLE_MAPS_API_KEY || "",
  center: { lat: 24.7136, lng: 46.6753 },
  zoom: 15,
  style: [
    {
      featureType: "all",
      elementType: "geometry",
      stylers: [{ color: "#242f3e" }],
    },
    {
      featureType: "all",
      elementType: "labels.text.fill",
      stylers: [{ color: "#746855" }],
    },
    {
      featureType: "all",
      elementType: "labels.text.stroke",
      stylers: [{ color: "#242f3e" }],
    },
    {
      featureType: "water",
      elementType: "geometry",
      stylers: [{ color: "#17263c" }],
    },
  ],
};

export default {
  ibtekarLocalBusinessSchema,
  localCitations,
  arabDirectories,
  createLocalSEOData,
  googleMapsConfig,
};