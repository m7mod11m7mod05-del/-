# Homepage parity patch with instagate.org

Applied changes:

1. Restored the homepage language toggle behavior to match the original public site:
   - Arabic -> English -> Arabic only.
   - Removed French from the visible homepage language cycle.

2. Restricted the persisted/default UI language used by the homepage shell to Arabic/English:
   - Existing `fr`, `zh`, or `hi` values in `localStorage.lang` are reset to Arabic on reload.
   - Internal French project-share routes remain supported by the broader codebase because the `Lang` type and French translations were not deleted.

3. Kept the homepage component order exactly as the original:
   - HeroSection
   - StatsSection
   - EconomySection
   - AboutSection
   - ContactSection
   - SiteFooter

4. Kept the modified backend data source intact:
   - StatsSection and EconomySection still use the MySQL adapter so the uploaded modified version remains compatible with its production backend.
   - The visual layout, labels, buttons, routes, and ordering are aligned with the original homepage source.

Files changed:

- `src/components/LangToggle.tsx`
- `src/contexts/I18nContext.tsx`

Reference checked:

- `https://instagate.org` homepage crawl showed the original Arabic homepage structure, including Arabic/English language controls, header/nav, hero, stats, economy tabs, sector cards, about, contact, and footer.
