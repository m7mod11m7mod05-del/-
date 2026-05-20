# Hindi Translation Update & Platform Logic Verification

## Summary
Hindi (`hi`) was added using the same platform language architecture already used for Arabic, English, French, and Chinese.

## Implemented Changes

### 1. Static i18n support
- Updated `src/contexts/I18nContext.tsx`.
- Extended `Lang` to:
  - `ar`
  - `en`
  - `fr`
  - `zh`
  - `hi`
- Added Hindi values to all static translation keys.
- Verified coverage: `259/259` static translation entries contain Hindi.
- Verified no Arabic text remains inside Hindi static values.

### 2. Language switcher
- Updated `src/components/LangToggle.tsx`.
- Language cycle is now:
  - Arabic → English → French → Chinese → Hindi → Arabic
- Hindi label is shown as `हिन्दी` with short indicator `हि`.

### 3. Runtime translation for future dynamic content
- Updated `src/components/RuntimeI18nTranslator.tsx`.
- Added:
  - `hiExact`
  - `hiReplacements`
- Runtime translation now supports:
  - English
  - French
  - Chinese
  - Hindi
- The translator preserves the original Arabic source text in:
  - `data-i18n-original-text`
  - `data-i18n-original-placeholder`
  - `data-i18n-original-title`
  - `data-i18n-original-aria-label`
  - `data-i18n-original-alt`

## Future Project Translation Logic
Future project data loaded from the database or API is translated by the runtime layer when the active language is changed.

This includes project-related dynamic text such as:
- Project titles
- Project descriptions
- Project sectors
- Project statuses
- Economy types
- Countries and regions
- Buttons, labels, placeholders, titles, aria-labels, and alt text

When switching directly between English, French, Chinese, and Hindi, the platform re-translates from the saved Arabic original instead of translating from the previously translated language. This prevents chained translation issues.

## Verification Commands
The following checks passed successfully:

```bash
npm ci
npm run typecheck
npm run build
```

Build result:

```text
✓ built in 23.43s
```

## Final Status
Hindi support is added and verified successfully inside the platform logic. Future project content will translate when switching to English, French, Chinese, or Hindi, while Arabic remains the original source language.
