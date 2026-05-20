export type ShareLang = "ar" | "en" | "fr";

type ProjectLike = {
  id?: string | number | null;
  title?: string | null;
  slug?: string | null;
  public_slug?: string | null;
  share_slug?: string | null;
  title_ar?: string | null;
  title_en?: string | null;
  title_fr?: string | null;
  slug_ar?: string | null;
  slug_en?: string | null;
  slug_fr?: string | null;
};

const LANGUAGE_PREFIX: Record<ShareLang, string> = {
  ar: "",
  en: "/en",
  fr: "/fr",
};

export const normalizeShareSlug = (value: string) =>
  decodeURIComponent(value)
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]+/gu, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

export const slugifyProjectTitle = (title?: string | null) => {
  const slug = normalizeShareSlug(title || "project");
  return slug || "project";
};

const localizedKey = (base: "title" | "slug", lang: ShareLang) => `${base}_${lang}` as keyof ProjectLike;

export const getProjectLocalizedTitle = (project: ProjectLike, lang: ShareLang = "ar") =>
  (project[localizedKey("title", lang)] as string | null | undefined) || project.title || project.title_ar || project.title_en || project.title_fr || String(project.id || "project");

export const getProjectShareSlug = (project: ProjectLike, lang: ShareLang = "ar") =>
  slugifyProjectTitle(
    (project[localizedKey("slug", lang)] as string | null | undefined) ||
      (project[localizedKey("title", lang)] as string | null | undefined) ||
      project.public_slug ||
      project.share_slug ||
      project.slug ||
      project.title ||
      project.title_ar ||
      project.title_en ||
      project.title_fr ||
      String(project.id || "project"),
  );

export const buildProjectAlternateLinks = (project: ProjectLike, origin?: string) => ({
  ar: buildProjectShareUrl(project, "ar", origin),
  en: buildProjectShareUrl(project, "en", origin),
  fr: buildProjectShareUrl(project, "fr", origin),
  "x-default": buildProjectShareUrl(project, "ar", origin),
});

export const getProjectSlugCandidates = (project: ProjectLike) => {
  const rawCandidates = [
    project.public_slug,
    project.share_slug,
    project.slug,
    project.slug_ar,
    project.slug_en,
    project.slug_fr,
    project.title,
    project.title_ar,
    project.title_en,
    project.title_fr,
    project.id != null ? String(project.id) : null,
  ];

  return new Set(
    rawCandidates
      .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
      .flatMap((value) => [value, slugifyProjectTitle(value)])
      .map(normalizeShareSlug)
      .filter(Boolean),
  );
};

export const projectMatchesShareSlug = (project: ProjectLike, slug: string) =>
  getProjectSlugCandidates(project).has(normalizeShareSlug(slug));

export const buildProjectSharePath = (project: ProjectLike, lang: ShareLang = "ar") =>
  `${LANGUAGE_PREFIX[lang]}/share/project/${encodeURIComponent(getProjectShareSlug(project, lang))}`;

export const buildProjectShareUrl = (project: ProjectLike, lang: ShareLang = "ar", origin?: string) => {
  const base = origin || (typeof window !== "undefined" ? window.location.origin : "");
  return `${base}${buildProjectSharePath(project, lang)}`;
};

export const buildProjectOgImagePath = (project: ProjectLike, lang: ShareLang = "ar") =>
  `/api/og/project/${encodeURIComponent(getProjectShareSlug(project, lang))}?lang=${lang}`;

export const buildProjectOgImageUrl = (project: ProjectLike, lang: ShareLang = "ar", origin?: string) => {
  const base = origin || (typeof window !== "undefined" ? window.location.origin : "");
  return `${base}${buildProjectOgImagePath(project, lang)}`;
};


export const buildProjectQrCodePath = (project: ProjectLike, lang: ShareLang = "ar") =>
  `/api/og/project/${encodeURIComponent(getProjectShareSlug(project, lang))}/qr.svg?lang=${lang}`;

export const buildProjectQrCodeUrl = (project: ProjectLike, lang: ShareLang = "ar", origin?: string) => {
  const base = origin || (typeof window !== "undefined" ? window.location.origin : "");
  return `${base}${buildProjectQrCodePath(project, lang)}`;
};
