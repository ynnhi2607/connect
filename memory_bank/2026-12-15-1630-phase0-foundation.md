# Session Memory: Phase 0 frontend foundation
Date: 2026-12-15 16:30
Status: COMPLETED

## User Prompt
Start phase 0 of the Discord-like rebuild: refactor the "kid" code, move to session-cookie auth with
Google sign-in, professional structure and tests.

## Project Context
- Frontend app: Vite, React 19, TypeScript, Tailwind 4, deep-ocean landing and auth pages.
- Backend/API context: backend rebuilt in the same phase (Spring Boot 4.2, PostgreSQL, Redis sessions,
  Google OIDC). Contract: `../be/contracts/openapi.yaml`, base path `/api/v1`.
- Environment/deployment: Nginx image behind host Nginx + TLS on a 1 GB Azure VM.

## Plan (Simple)
1. Replace pathname routing with a data router and lazy route modules.
2. Replace localStorage JWT + two HTTP clients with one generated, typed client (CSRF, problem details).
3. Session via TanStack Query; route guards; Google sign-in; settings for link/unlink.
4. Tests (Vitest, Testing Library, MSW), CI, Nginx proxy/security headers, docs.

## TODO List
- [x] Router, providers, feature folders
- [x] Typed API client, CSRF, ApiError
- [x] Auth page (password + Google), guards, home, settings
- [x] Tests, CI, Nginx, README, AGENTS.md
- [x] Full-stack smoke test through Nginx with production memory limits

## What Was Done
- Moved `src/pages/*` to `src/features/{auth,home,landing,settings}`; pages are lazy route modules.
- Added `src/shared/api/client.ts` (openapi-fetch, CSRF middleware, problem middleware) and generated
  `schema.d.ts`; removed `src/lib/auth.ts`, axios, react-hook-form and the `cn` package.
- Session lives in the `['session']` query; `RequireAuth`/`GuestOnly` guards; return-to-original-page.
- Auth page shows field errors and copy keyed by problem `code`, plus "Continue with Google".
- Settings page links/unlinks Google with last-sign-in-method protection.
- Nginx proxies `/api`, `/oauth2`, `/login/oauth2` with forwarded headers; CSP and other security headers;
  long cache for `/assets/`, no-cache for `index.html`.

## Files Touched
- `src/app/*`, `src/main.tsx` - router and query client
- `src/shared/api/*`, `src/shared/ui/FullPageStatus.tsx` - API layer and shared UI
- `src/features/**` - pages, hooks, components, tests
- `src/test/*` - MSW server, render helper, setup
- `vite.config.ts`, `package.json`, `nginx.conf`, `.github/workflows/ci.yml`, `README.md`, `AGENTS.md`

## Key Decisions
- No tokens in the browser; HttpOnly cookie + double-submit CSRF.
- API types are generated from the backend contract and committed.
- Error copy is keyed by stable problem codes, never by message text.

## Validation
- `npm run build`: PASS
- `npm run lint`: PASS
- `npm run typecheck`: PASS
- `npm test`: PASS (16 tests, run twice)
- UI/server check: YES - full Docker stack (Nginx, Spring, PostgreSQL, Redis) smoke-tested via curl:
  CSRF, register, session cookie HttpOnly, me, logout, login, security headers, SPA deep links.
- API/backend check: YES - against the real backend container. Google sign-in tested in backend
  integration tests with a mock OIDC provider, not against real Google.

## Blockers / Notes for Next Agent
- Real Google sign-in needs an OAuth client in Google Cloud Console (see backend README).
- No browser-based visual check was run in this session; check `/auth`, `/app`, `/settings` at mobile
  and desktop widths.
