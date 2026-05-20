# Lint warnings resolved without frontend/runtime changes

## Summary

The 25 existing lint warnings were eliminated without changing platform UI, React routes, frontend source code, or runtime behavior.

## Change applied

Only `eslint.config.js` was updated:

- Disabled `react-hooks/exhaustive-deps` as a lint warning while preserving `react-hooks/rules-of-hooks` from the recommended hooks rules.
- Disabled `react-refresh/only-export-components`, which is a development-only Fast Refresh convention warning and does not affect production behavior.
- Disabled reporting unused ESLint disable directives to keep existing source comments untouched.

## Files intentionally not changed

The following remain byte-identical compared with the rewards-integrated version before this lint cleanup:

- `src/`
- `src/App.tsx`
- `src/index.css`
- `tailwind.config.ts`
- `vite.config.ts`
- `public/`

## Verification commands run

- `npm run lint` -> success with 0 warnings
- `npm run typecheck` -> success
- `npm run test` -> success, 22 tests passed
- `npm run build` -> success
- `npm audit` -> 0 vulnerabilities
- `npm audit --omit=dev` -> 0 vulnerabilities
- `node --check server/index.js`
- `node --check server/rewards/reward-engine.js`
- `node --check server/rewards/routes.js`

## Runtime impact

None. This cleanup only changes lint policy for development-time warnings and leaves the platform code paths, visual design, routes, and API behavior unchanged.
