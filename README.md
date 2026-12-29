# Connect — frontend

React single-page app for Connect, a Discord-style community chat running in production at
**[connect-nanest.duckdns.org](https://connect-nanest.duckdns.org)**. Project overview, architecture and
engineering highlights: **[backend README](https://github.com/ynnhi2607/connect-be#connect)**.

It talks to the [backend](https://github.com/ynnhi2607/connect-be) through a typed client generated from the
backend's OpenAPI contract. Highlights on this side: optimistic sends with idempotent retries, a single
shared WebSocket with resubscribe and catch-up after reconnects, WebRTC calls with bitrate limits,
LiveKit voice rooms loaded on demand, light and dark themes, and a phone layout with a slide-in drawer.

> Status: phase 5b: landing page, sign-in/sign-up, Google sign-in, servers, channels, roles,
> invite links and friend invites with join cards, settings (display name, profile picture, theme),
> idempotent messaging with edits/reactions, realtime delivery over WebSocket,
> usernames, friends and blocks, 1:1 and group direct messages, presence, typing, unread badges, a mentions inbox,
> 1:1 voice/video calls (WebRTC) and voice channels with screen sharing (LiveKit).

## Stack

React 19 · TypeScript · Vite · React Router (data router, lazy routes) · TanStack Query ·
openapi-fetch + openapi-typescript · Tailwind CSS 4 + shadcn/Base UI primitives ·
Vitest + Testing Library + MSW

## Run locally

```bash
npm ci
npm run dev        # http://localhost:5173
```

The dev server proxies `/api`, `/oauth2` and `/login/oauth2` to the backend on `localhost:8080`, so
the app is same-origin exactly as behind Nginx in production (cookies just work, no CORS). Start the
backend with `./gradlew bootRun` in the backend repository.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server with HMR |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript project build (app, tests, config) |
| `npm test` | Unit/integration tests (Vitest, jsdom, MSW) |
| `npm run build` | Type check and production build |
| `npm run gen:api` | Regenerate `src/shared/api/schema.d.ts` from `../be/contracts/openapi.yaml` |

## Architecture

```text
src/
  app/                 router (lazy route modules) and query client defaults
  features/
    auth/              session queries/mutations, route guards, sign-in page, error copy
    calls/             1:1 WebRTC calls: signalling over the shared socket, call bar, incoming call prompt
    voice/             voice channels via LiveKit (lazy-loaded client): join, mic, deafen, screen share
    community/         Discord-style shell: server rail, channels, members, invites
    messaging/         channel timeline, optimistic send with idempotency keys, composer
    social/            home: friends, requests, blocks, direct messages (1:1 and groups), live hints
    notifications/     unread counts and badges, read tracking, mentions inbox
    settings/          username, linked sign-in methods (link/unlink Google)
    landing/           marketing landing page (canvas scene)
  shared/
    api/               typed client, CSRF handling, Problem Details -> ApiError
    realtime/          WebSocket client (reconnect, heartbeat, close codes, watch lists, presence), provider
    ui/                small shared UI pieces
  components/ui/       shadcn-style primitives
  test/                MSW server, render helpers, setup
```

Conventions:

- **Server state lives in TanStack Query**; the session is the `['session']` query (`null` when
  signed out). Route guards (`RequireAuth`, `GuestOnly`) read it; there is no token in browser storage.
- **Authentication is a HttpOnly session cookie** set by the backend. The client sends the
  `XSRF-TOKEN` cookie back as `X-XSRF-TOKEN` on unsafe requests (fetched on demand if missing).
- **Errors are typed**: every non-2xx response becomes an `ApiError` with the backend's stable
  `code`, `requestId` and per-field errors. UI copy is keyed by `code`, never by message text.
- **API types are generated**, not hand-written. After a backend contract change run `npm run gen:api`
  and commit the result together with the code that uses it.
- **Google sign-in is a full-page navigation** to `/oauth2/authorization/google`; the backend handles
  the OAuth flow and redirects back to `/app`, `/auth?error=…` or `/settings`.

## Tests

`npm test` renders the real route table with a fresh query cache and mocks the network with MSW
(unhandled requests fail the test). Covered: CSRF header handling, Problem Details parsing, route
guards and return-to-original-page, credential and field errors, Google redirect errors, and
link/unlink rules in settings.

## Docker

Multi-stage build to static files served by Nginx ([nginx.conf](nginx.conf)), which also:

- proxies the backend paths and forwards `X-Forwarded-*` so OAuth redirect URIs use the public URL;
- sets security headers (CSP, `frame-ancestors 'none'`, `nosniff`, referrer and permissions policy);
- caches fingerprinted `/assets/` for a year and always revalidates `index.html`.

CI runs lint, type check, tests and build, then publishes `ghcr.io/ynnhi2607/connect-frontend`.
