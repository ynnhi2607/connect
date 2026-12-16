# Session Memory: Phase 1a community UI
Date: 2026-12-16 21:00
Status: COMPLETED

## User Prompt
Implement phase 1a: servers, channels, roles and invite links with a Discord-like UI.

## Project Context
- Frontend app: React 19, data router, TanStack Query, typed openapi-fetch client.
- Backend/API context: `/api/v1/servers`, `/channels`, `/members`, `/invites` (backend branch
  `feat/phase1a-community`). Contract regenerated into `src/shared/api/schema.d.ts`.
- Environment/deployment: unchanged.

## Plan (Simple)
1. Community query/mutation hooks with central query keys.
2. Shell: server rail, channel sidebar with server menu, channel view placeholder, member list.
3. Dialogs (create server, create channel, invite), invite page, empty state.
4. Tests with MSW.

## TODO List
- [x] Hooks and routes (`/app`, `/app/servers/:id[/channels/:id]`, `/invite/:token`)
- [x] Components and styling
- [x] Tests, lint, typecheck, build

## What Was Done
- `features/community`: AppLayout, AppHome (empty state + paste invite), ServerPage, InvitePage,
  components (ServerRail, ChannelSidebar with Base UI Menu, MemberList with role actions, UserBar,
  dialogs), `utils.ts`, `community.css`.
- `shared/ui/Modal` on Base UI Dialog; error copy moved to `shared/api/messages.ts` with community codes.
- Old `features/home/HomePage` removed; its CSS moved to `features/settings/settings.css`.
- `.gitattributes` forces LF (a Windows checkout had turned every file into CRLF).

## Files Touched
- `src/features/community/**`, `src/shared/ui/Modal.tsx`, `src/shared/ui/modal.css`
- `src/app/routes.tsx`, `src/shared/api/messages.ts`, `src/shared/api/schema.d.ts`, `src/test/server.ts`
- `README.md`, `.gitattributes`

## Key Decisions
- Server rail button is "Add a server" so it is distinguishable from the empty-state "Create a server".
- Invite tokens are shown once; the dialog offers expiry and max-use presets (0 = unlimited).
- Losing access to a server (404) redirects to `/app`.

## Validation
- `npm run build`: PASS
- `npm run lint`: PASS
- `npm run typecheck`: PASS
- `npm test`: PASS (25 tests, run twice, no unhandled MSW requests)
- UI/server check: NO - user tests the running app.
- API/backend check: NO for the UI; backend endpoints covered by backend integration tests.

## Blockers / Notes for Next Agent
- Messages (phase 1b) replace the channel placeholder and enable the composer.
- Mobile layout is basic (channel list stacks above the channel view).
