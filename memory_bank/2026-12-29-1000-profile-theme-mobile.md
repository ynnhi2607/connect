# Session Memory: Profile, invites, light theme, phone layout
Date: 2026-12-29 10:00
Status: COMPLETED

## User Prompt
Fix voice in production, reduce video call lag, invite people straight into a server, edit name and
profile picture, add a light mode, fix the settings Back button overlapping content, make chat usable on
phones, and present the project for a CV.

## Project Context
- Frontend app: React 19 + Vite, custom CSS with theme tokens in `src/index.css`.
- Backend/API context: new endpoints `PUT /api/v1/me/display-name`, `PUT/DELETE /api/v1/me/avatar`,
  `GET /api/v1/users/{id}/avatar`; `UserProfile.avatarVersion`.
- Environment/deployment: LiveKit Cloud keys added to production `.env.prod` (voice works there now).

## Plan (Simple)
1. Calls: modest video constraints and a bitrate cap.
2. Invites: invite friends by DM, invite links render as join cards.
3. Profile: display name and avatar in settings, avatars everywhere.
4. Theme tokens with light mode; landing and auth stay dark.
5. Phone layout: drawer for the rail and sidebar.

## TODO List
- [x] Video constraints and sender tuning
- [x] Friend invites and invite embeds
- [x] Display name and avatar picker
- [x] Light/dark/system theme
- [x] Phone drawer layout
- [x] README storefront (backend repo) and links from this README

## What Was Done
- `CallProvider`: 640x360 up to 24 fps, 800 kbps cap, maintain-framerate, audio processing on.
- `InviteDialog`: friends not yet in the server with Invite buttons (creates one 7-day link, posts it in the
  DM); `InviteEmbed` shows a join card under messages containing invite links.
- `DisplayNameForm`, `AvatarPicker` (+ `resizeAvatar`: centre crop to 256 px WebP/JPEG in the browser).
- `Avatar` loads `/api/v1/users/{id}/avatar` (`photoOf`), falls back to initials, remembers misses.
- Theme: `src/shared/theme.ts` (localStorage preference, `<html data-theme>`), tokens in `index.css`,
  feature CSS uses `rgb(var(--fg-rgb) / a)` and surface tokens; `.theme-dark` forces dark on landing/auth.
- Phone: `MobileNavContext` in `AppLayout`, `MobileNavButton` in headers, drawer CSS in `community.css`.
- Settings top bar is a full-width frosted bar.

## Files Touched
- `src/index.css`, `src/main.tsx`, `src/shared/theme.ts`, `src/shared/ui/{Avatar.tsx,controls.css,modal.css}`
- `src/features/settings/*`, `src/features/community/*`, `src/features/social/*`
- `src/features/messaging/*`, `src/features/calls/*`, `src/features/voice/*`
- `src/features/landing/LandingPage.tsx`, `src/shared/api/schema.d.ts`, `src/test/server.ts`, `README.md`

## Key Decisions
- Avatars are stored by the backend (Postgres) and fetched by URL; no avatar field added to every DTO.
- Light mode uses a deep gold accent (`#8a6a00`) because the neon cream disappears on white.
- Invites stay consent-based: a friend gets a link in their DM and chooses to join.

## Validation
- `npm run build`: PASS
- `npm run lint`: PASS
- `npm run typecheck`, `npx vitest run --maxWorkers=2`: PASS (85 tests)
- UI/server check: NO - phone layout and light mode not checked in a real browser by the agent

## Blockers / Notes for Next Agent
- Full parallel test runs can time out on a slow WSL; use `--maxWorkers=2`.
- Demo GIF and a demo account still need to be added to the backend README by the user.
