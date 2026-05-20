const LANGUAGE_ORDER = {
  ar: ['ar', 'en', 'fr'],
  en: ['en', 'ar', 'fr'],
  fr: ['fr', 'en', 'ar'],
};

export function pickLocalizedValue(project = {}, baseKey, lang = 'ar', fallbackKeys = []) {
  const keys = [...(LANGUAGE_ORDER[lang] || LANGUAGE_ORDER.ar).map((code) => `${baseKey}_${code}`), baseKey, ...fallbackKeys];
  for (const key of keys) {
    const value = project[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number') return String(value);
  }
  return '';
}

export function getProjectTranslation(project = {}, lang = 'ar') {
  return {
    title: pickLocalizedValue(project, 'title', lang),
    description: pickLocalizedValue(project, 'description', lang, ['short_description', 'summary']),
    slug: pickLocalizedValue(project, 'slug', lang, ['public_slug', 'share_slug']),
    metaTitle: pickLocalizedValue(project, 'meta_title', lang),
    metaDescription: pickLocalizedValue(project, 'meta_description', lang),
  };
}
