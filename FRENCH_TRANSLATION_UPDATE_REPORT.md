# French Translation Update Report

## Summary
- Added French (`fr`) as a first-class platform language alongside Arabic (`ar`) and English (`en`).
- Extended the core `I18nContext` translation table so every existing translation key now has Arabic, English, and French values.
- Updated the language switcher to cycle through Arabic → English → French → Arabic.
- Updated runtime translation logic so Arabic text loaded dynamically later, including project titles, project descriptions, categories, statuses, regions, and placeholders, is translated when the selected language is English or French.
- Preserved Arabic originals in `data-i18n-original-*` attributes so switching back to Arabic restores the original content.

## Future project translation behavior
Dynamic content is handled by `RuntimeI18nTranslator` through a `MutationObserver`. This means projects or ideas that appear after page load, including newly fetched API/database records, are scanned and translated automatically when the UI language is English or French.

The runtime layer translates:
- visible text nodes
- placeholders
- titles
- aria-labels
- alt text

This supports future project content without requiring every project record to be manually hard-coded into the React translation table.

## Files changed
- `src/contexts/I18nContext.tsx`
- `src/components/LangToggle.tsx`
- `src/components/RuntimeI18nTranslator.tsx`

## Verification
- `npm run typecheck` passed.
- `npm run build` passed.
