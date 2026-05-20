# Chinese Translation Update & Verification

## Summary
Chinese (`zh`) was added using the same localization architecture already used for Arabic, English, and French.

## Implemented changes
- Extended `Lang` in `src/contexts/I18nContext.tsx` to include `zh`.
- Added Chinese translations to all static `translations` entries.
- Updated localStorage language validation to preserve `zh`.
- Updated `LangToggle` sequence to:
  - Arabic → English → French → Chinese → Arabic
- Updated document language/direction behavior:
  - Arabic: `rtl`
  - English, French, Chinese: `ltr`
- Extended `RuntimeI18nTranslator` to support Chinese for dynamic DOM text.
- Added `zhExact` and `zhReplacements` dictionaries for runtime content.
- Kept the original Arabic text as the canonical source via `data-i18n-original-text` and `data-i18n-original-*` attributes, so switching directly between English, French, and Chinese re-translates from the Arabic original instead of translating from a previously translated language.

## Future project translation guarantee
Future project content injected from API/database is handled by `RuntimeI18nTranslator` as long as it appears in the DOM as Arabic text. This includes dynamic project titles, descriptions, sectors, statuses, locations, placeholders, titles, aria-labels, and alt text.

When the user changes language:
- English uses the English runtime dictionary/rules.
- French uses the French runtime dictionary/rules.
- Chinese uses the Chinese runtime dictionary/rules.
- Arabic restores the saved Arabic original.

## Verification performed
- Static translation entries with Chinese: 259/259.
- Runtime Chinese exact dictionary entries: 236/236.
- No Arabic fallback remained inside static Chinese translations.
- No Arabic fallback remained inside `zhExact` runtime values.
- `npm ci` completed successfully.
- `npm run typecheck` completed successfully.
- `npm run build` completed successfully.

## Key files changed
- `src/contexts/I18nContext.tsx`
- `src/components/LangToggle.tsx`
- `src/components/RuntimeI18nTranslator.tsx`
