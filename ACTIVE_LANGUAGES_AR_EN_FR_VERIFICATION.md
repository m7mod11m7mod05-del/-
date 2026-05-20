# Active Languages Verification

## Scope
Chinese and Hindi were kept as future-language resources but removed from the active platform language flow.
The platform is currently restricted to Arabic, English, and French.

## Changes applied
- `Lang` is now limited to `"ar" | "en" | "fr"`.
- `FutureLang` keeps `"zh" | "hi"` for later rollout without exposing them now.
- `ENABLED_LANGS` is set to `["ar", "en", "fr"]`.
- `FUTURE_LANGS` is set to `["zh", "hi"]`.
- `LangToggle` now cycles only:
  - Arabic -> English
  - English -> French
  - French -> Arabic
- Saved browser language values of `zh` or `hi` are automatically reset to Arabic on startup.
- Runtime dynamic translation currently applies only to English and French.
- Project content loaded later from database/API still uses the same Arabic-original preservation logic and translates to English or French when those languages are selected.

## Future readiness
- Chinese and Hindi translation dictionaries were not deleted.
- They are dormant now and can be re-enabled later by adding them back to the active language type and toggle flow.

## Verification
- `npm ci` completed successfully.
- `npm run typecheck` completed successfully.
- `npm run build` completed successfully.
- Build output ended with: `✓ built in 23.68s`.
