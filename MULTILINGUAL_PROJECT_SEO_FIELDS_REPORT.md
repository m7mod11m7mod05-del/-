# Multilingual project SEO fields update

This update separates project SEO content from runtime UI translation.

## Saved per project

When a user adds a project, the form can now save:

- `title_ar`, `title_en`, `title_fr`
- `description_ar`, `description_en`, `description_fr`
- `slug_ar`, `slug_en`, `slug_fr`
- `meta_title_ar`, `meta_title_en`, `meta_title_fr`
- `meta_description_ar`, `meta_description_en`, `meta_description_fr`

The legacy `title` and `description` fields remain populated for backwards compatibility.

## Public project pages

The public share page now selects localized persisted values based on the route language:

- `/share/project/:slug` uses Arabic fields first.
- `/en/share/project/:slug` uses English fields first.
- `/fr/share/project/:slug` uses French fields first.

Fallback order is safe, so older projects without localized fields still render.

## SEO tags

The page now uses saved localized SEO fields for:

- `document.title`
- `meta description`
- Open Graph title/description
- Twitter title/description
- canonical URL
- hreflang URLs
- JSON-LD title/description

## Slug behavior

Share links are built from language-specific slugs when present:

- Arabic: `slug_ar`
- English: `slug_en`
- French: `slug_fr`

Slug matching accepts old and new fields so existing links continue to work.

## Notes

This project currently stores app table rows through the MySQL JSON-backed `app_records` abstraction, so adding these fields does not require a table migration in the current architecture. If the projects table later becomes a physical SQL table, add matching nullable columns.
