# Session Memory: Phase 1b messaging UI
Date: 2026-12-17 10:00
Status: COMPLETED

## User Prompt
Implement phase 1b: sending messages with idempotency and the channel timeline.

## Project Context
- Frontend app: React 19, TanStack Query, typed openapi-fetch client.
- Backend/API context: `POST /api/v1/channels/{id}/messages` with `Idempotency-Key` (201 new,
  200 replay, 409 key reuse); `GET …/messages?before&limit` keyset history with `hasMore`,
  `nextBefore`, `head`. `seq` is a decimal string.
- Environment/deployment: unchanged.

## Plan (Simple)
1. History as an infinite query (page 0 = latest, next pages older).
2. Client outbox with optimistic states and stable idempotency keys.
3. Timeline (grouping, load older, scroll anchoring) and composer.
4. Polling of the latest page until the realtime gateway (phase 2).

## TODO List
- [x] `features/messaging/api.ts` (history, outbox, polling, cache helpers)
- [x] `ChannelChat`, `MessageItem`, `Composer`, `messaging.css`
- [x] Tests

## What Was Done
- Optimistic send: pending message shown immediately; on failure it stays with Retry/Discard and the
  same Idempotency-Key, so retries never duplicate.
- Timeline groups consecutive messages by author (7 min window), keeps the viewport still when older
  pages load, sticks to the bottom for new messages.
- Composer: Enter sends, Shift+Enter new line, Enter ignored while an IME composes (Vietnamese
  Telex/VNI), character counter near 4000 (code points, like the server).
- Latest page polled every 4 s while visible; merges by id and resets if more than a page was missed.
- Vitest `testTimeout` raised to 15 s (first test per file transforms lazy route modules).

## Files Touched
- `src/features/messaging/**`, `src/features/community/ServerPage.tsx`, `src/features/community/community.css`
- `src/shared/api/schema.d.ts`, `src/test/server.ts`, `vite.config.ts`

## Key Decisions
- Sequences compared as BigInt.
- Polling is a stop-gap; phase 2 replaces it with WebSocket events and catch-up from `head`.

## Validation
- `npm run build`: PASS
- `npm run lint`: PASS
- `npm run typecheck`: PASS
- `npm test`: PASS (30 tests, run twice)
- UI/server check: NO - user tests the running app.
- API/backend check: NO in the UI; backend covered by its integration tests (T01–T04).

## Blockers / Notes for Next Agent
- Edit/delete/reactions are phase 1c.
