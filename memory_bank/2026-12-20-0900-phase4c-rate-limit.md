# Session Memory: Phase 4c rate limiting and resilience
Date: 2026-12-20 09:00
Status: COMPLETED (local, not committed until the user asks)

## User Prompt
4b merged; continue with 4c (rate limiting, Redis outage policy, revocation hardening).

## Project Context
- Backend answers 429 `rate_limited` with `Retry-After` (and `retryAfterSeconds` in the body), and 503
  `service_unavailable` with `Retry-After` while Redis is down.

## Plan (Simple)
1. Parse Retry-After into `ApiError.retryAfterSeconds`.
2. Messages for `rate_limited` (with the wait) and `service_unavailable`.
3. Resend a message automatically after Retry-After (same idempotency key, up to 3 times).

## TODO List
- [x] ApiError.retryAfterSeconds
- [x] Copy for rate_limited / service_unavailable
- [x] Automatic resend in the message outbox
- [x] Tests (rate-limit.test.tsx)

## What Was Done
- `src/shared/api/{problem.ts,messages.ts}`, `src/features/messaging/api.ts`, `rate-limit.test.tsx`.

## Files Touched
- `src/shared/api/problem.ts`, `src/shared/api/messages.ts`, `src/features/messaging/api.ts`,
  `src/features/messaging/rate-limit.test.tsx`, `src/shared/api/schema.d.ts`, `README.md`

## Key Decisions
- Only sends retry automatically (they are idempotent); other mutations show the message.

## Validation
- `npm run typecheck`, `npm run lint`, `npm run build`: PASS
- `npm test`: PASS (73 tests)
- UI/server check: NO - user tests the running app.

## Blockers / Notes for Next Agent
- Deploy: the edge Nginx now overwrites X-Forwarded-For (deploy repo PR) so per-IP limits cannot be spoofed.
