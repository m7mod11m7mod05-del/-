# Public Project Page Components Update

Implemented the requested public project page components for `/share/project/:slug`, `/en/share/project/:slug`, and `/fr/share/project/:slug`.

## Added visible sections
- Project title
- Short description
- Detailed description
- Sector
- Country / city
- Project stage
- Funding type needed
- Project status
- Project images or logo
- Strengths
- Problem solved by the project
- Target audience
- Revenue model
- Contact project owner button
- Share project button
- Add your own project button

## Compatibility
The page reads current fields already used by the existing app and also supports likely future field names such as `detailed_description`, `funding_type`, `stage`, `problem`, `target_audience`, `revenue_model`, `logo_url`, and `image_url`.
Missing optional fields are shown with safe fallback text instead of breaking the page.

## Verification
- `npm run typecheck` passed
- `npm run lint` passed
- `npm run build` passed
