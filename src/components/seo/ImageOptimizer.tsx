/**
 * Image Optimization Utilities
 * Lazy loading, WebP conversion, responsive images, and performance optimization
 */

import { useState, useEffect, useCallback } from "react";

// Image loading states
export interface ImageState {
  loaded: boolean;
  error: boolean;
  loading: boolean;
}

// Hook for lazy loading images
export const useLazyImage = (src: string, options?: {
  threshold?: number;
  rootMargin?: string;
  placeholder?: string;
}) => {
  const [imageState, setImageState] = useState<ImageState>({
    loaded: false,
    error: false,
    loading: true,
  });
  const [imageSrc, setImageSrc] = useState(options?.placeholder || "");

  const handleImageLoad = useCallback(() => {
    setImageState({ loaded: true, error: false, loading: false });
    setImageSrc(src);
  }, [src]);

  const handleImageError = useCallback(() => {
    setImageState({ loaded: false, error: true, loading: false });
  }, []);

  useEffect(() => {
    if (!src) return;

    const img = new Image();
    img.src = src;

    img.onload = handleImageLoad;
    img.onerror = handleImageError;

    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [src, handleImageLoad, handleImageError]);

  return { ...imageState, src: imageSrc };
};

// Lazy loading hook using IntersectionObserver
export const useIntersectionObserver = (
  ref: React.RefObject<Element>,
  options?: IntersectionObserverInit
) => {
  const [isIntersecting, setIsIntersecting] = useState(false);

  useEffect(() => {
    if (!ref.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsIntersecting(true);
          observer.disconnect();
        }
      },
      {
        threshold: options?.threshold || 0.1,
        rootMargin: options?.rootMargin || "100px",
        ...options,
      }
    );

    observer.observe(ref.current);

    return () => observer.disconnect();
  }, [ref, options]);

  return isIntersecting;
};

// Responsive image srcset generator
export const generateSrcSet = (
  baseSrc: string,
  widths: number[] = [320, 640, 960, 1280, 1920]
): string => {
  // For CDN-based images (use image service like Cloudinary/Imgix)
  // This is a placeholder - actual implementation depends on your image CDN
  return widths
    .map((w) => {
      // Example: append width parameter to URL
      const separator = baseSrc.includes("?") ? "&" : "?";
      return `${baseSrc}${separator}w=${w} ${w}w`;
    })
    .join(", ");
};

// Lazy loaded image component props
export interface LazyImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
  decoding?: "async" | "sync" | "auto";
  sizes?: string;
  srcSet?: string;
  placeholder?: string;
  onLoad?: () => void;
  onError?: () => void;
}

// Generate picture element sources for WebP with fallback
export const generatePictureSources = (
  src: string,
  formats: ("webp" | "avif")[] = ["webp"]
) => {
  return formats.map((format) => {
    // For actual implementation, you'd use a CDN transformation
    // Example with Cloudinary: src.replace('/upload/', `/upload/f_${format},q_auto/`)
    const transformedSrc = src; // Placeholder
    return {
      type: `image/${format}`,
      srcSet: `${transformedSrc} ${format}`,
    };
  });
};

// Image optimization utilities
export const imageOptimization = {
  // Generate blur placeholder (base64)
  generateBlurPlaceholder: (): string => {
    return "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MDAiIGhlaWdodD0iMzAwIj48cmVjdCB3aWR0aD0iNDAwIiBoZWlnaHQ9IjMwMCIgZmlsbD0iI2Y3ZjdmNyIvPjwvc3ZnPg==";
  },

  // Preload critical images
  preloadImage: (src: string, as: "image" | "fetch" = "image") => {
    if (typeof window === "undefined") return;

    const link = document.createElement("link");
    link.rel = "preload";
    link.as = as;
    link.href = src;
    document.head.appendChild(link);
  },

  // Lazy load multiple images
  lazyLoadImages: (selector: string = "img[data-src]") => {
    if (typeof window === "undefined") return;

    const images = document.querySelectorAll(selector);

    const imageObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const img = entry.target as HTMLImageElement;
            const src = img.getAttribute("data-src");
            if (src) {
              img.src = src;
              img.removeAttribute("data-src");
              imageObserver.unobserve(img);
            }
          }
        });
      },
      {
        rootMargin: "50px 0px",
        threshold: 0.01,
      }
    );

    images.forEach((img) => imageObserver.observe(img));

    return () => imageObserver.disconnect();
  },

  // Detect WebP support
  supportsWebP: async (): Promise<boolean> => {
    if (typeof window === "undefined") return false;

    const webpData =
      "data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAQAAAAfQ//73v/+BiOh/AAA=";

    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = webpData;
    });
  },

  // Generate responsive image sources
  getResponsiveSources: (baseSrc: string, sizes: { [key: string]: string }) => {
    return Object.entries(sizes).map(([breakpoint, size]) => ({
      media: `(min-width: ${breakpoint})`,
      srcSet: `${baseSrc}?w=${breakpoint.replace("px", "")} ${breakpoint}`,
      size,
    }));
  },
};

// Next-gen image formats support detection
export const detectImageFormatSupport = async () => {
  if (typeof window === "undefined") {
    return { webp: false, avif: false };
  }

  const [webp, avif] = await Promise.all([
    imageOptimization.supportsWebP(),
    new Promise<boolean>((resolve) => {
      const avifData = "data:image/avif;base64,AAAAIGZ0eXBhdmltAAAAAG1pZjEAAAAIABXAAEABQAAAEAGAAoAAAAEAAACAAAAAAAQAMAAAAF0AAABEAAEAAAAQAAAAAAAAAAAAAAA//8AAABDcmVhdGVkIHdpdGggbrVjZm8AAAAAZ29Qb2tlcyBpbiBzZWdtZW50IGJ5IGJpbGwgb2YgdGhlIGltYWdlIGJhY2sAAAAAAAAAAAAAAA==";
      const img = new Image();
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = avifData;
    }),
  ]);

  return { webp, avif };
};

// Image performance metrics
export interface ImageMetrics {
  size: number;
  width: number;
  height: number;
  format: string;
  loadingTime: number;
}

export const measureImagePerformance = async (src: string): Promise<ImageMetrics> => {
  const startTime = performance.now();

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const loadingTime = performance.now() - startTime;
      resolve({
        size: 0, // Would need server-side measurement
        width: img.naturalWidth,
        height: img.naturalHeight,
        format: src.split(".").pop() || "unknown",
        loadingTime,
      });
    };
    img.onerror = () => {
      resolve({
        size: 0,
        width: 0,
        height: 0,
        format: "error",
        loadingTime: performance.now() - startTime,
      });
    };
    img.src = src;
  });
};

export default {
  useLazyImage,
  useIntersectionObserver,
  generateSrcSet,
  generatePictureSources,
  imageOptimization,
  detectImageFormatSupport,
  measureImagePerformance,
};