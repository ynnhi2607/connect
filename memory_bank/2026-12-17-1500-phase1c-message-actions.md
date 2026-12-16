# Session Memory: Phase 1c message actions
Date: 2026-12-17 15:00
Status: COMPLETED

## User Prompt
Implement phase 1c: edit, delete and reactions.

## Project Context
- Frontend app: React 19, TanStack Query, typed openapi-fetch client.
- Backend/API context: `PATCH …/messages/{id}` (Idempotency-Key + If-Match version; 409
  version_conflict, 428 without If-Match), `DELETE …/messages/{id}` (tombstone),
  `PUT/DELETE …/messages/{id}/reactions/{emoji}` (desired state). `MessageView` now has `editedAt`
  (nullable), `deleted`, `reactions[{emoji,count,me}]`.
- Environment/deployment: unchanged.

## Plan (Simple)
1. Mutation hooks that write the server's returned state into the history cache.
2. Committed message component: hover toolbar, inline editor, delete confirmation, reaction bar.
3. Cache merge that also replaces changed messages (polling sees edits/reactions on the latest page).

## TODO List
- [x] `useMessageActions`, merge by version/reactions
- [x] `CommittedMessage`, `MessageEditor`, `ReactionBar`, styles
- [x] Tests

## What Was Done
- Edit: inline, Enter saves, Escape cancels, IME-safe; sends If-Match with the cached version; on 409
  shows an explanation and reloads history.
- Delete: confirmation modal; tombstone renders as "Message deleted".
- Reactions: chips with aria-pressed toggle desired state; quick picker (8 emoji) in a Base UI menu.
- Permissions in the UI mirror the server: author edits; author or moderator deletes.

## Files Touched
- `src/features/messaging/api.ts`, `ChannelChat.tsx`, `messaging.css`
- `src/features/messaging/components/{CommittedMessage,MessageEditor,ReactionBar,MessageItem}.tsx`
- `src/features/community/ServerPage.tsx` (passes `myRole`), `src/shared/api/schema.d.ts`
- Tests: `message-actions.test.tsx`, factory update in `messaging.test.tsx`

## Key Decisions
- One idempotency key per user action; the server's response is the source of truth for the cache.
- Polling only refreshes the latest page; edits to older messages appear with realtime events (phase 2).

## Validation
- `npm run build`, `npm run lint`, `npm run typecheck`: PASS
- `npm test`: PASS (39 tests)
- UI/server check: NO - user tests the running app.
- API/backend check: covered by backend integration tests (T05, T06).

## Blockers / Notes for Next Agent
- Phase 2 (WebSocket gateway, catch-up from `head`) will replace polling.
