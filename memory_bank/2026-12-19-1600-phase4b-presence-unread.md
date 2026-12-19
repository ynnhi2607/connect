# Session Memory: Phase 4b presence, typing, unread, mentions
Date: 2026-12-19 16:00
Status: COMPLETED (local, not committed until the user asks)

## User Prompt
4a merged; build 4b (presence, typing, read state/unread, mention notifications).

## Project Context
- Backend/API context: `GET /api/v1/me/unread`, `PUT /api/v1/channels/{id}/read-state`,
  `GET /api/v1/me/notifications`, `POST /api/v1/me/notifications/read`. New socket frames (see
  `../be/contracts/asyncapi.yaml`): client `watch`, `typing`; server `watching`, `presence`, `typing`,
  `activity`, `hint` topics `unread` and `notifications`.

## Plan (Simple)
1. RealtimeClient: watch list (re-sent on reconnect), presence map, typing and activity listeners.
2. Unread/notifications feature: queries, read tracker, inbox.
3. Badges (rail, channels, DMs), presence dots, typing indicator, mention highlighting.
4. Tests.

## TODO List
- [x] RealtimeClient watch/presence/typing/activity
- [x] `useRealtimeWatch` (servers in the rail; friends, DM partners, open server's members)
- [x] Unread badges, mention badges, read tracking when visible and scrolled to the bottom
- [x] Typing indicator and throttled typing signal
- [x] Mentions inbox in the server rail
- [x] Tests (presence-unread.test.tsx)

## What Was Done
- `src/features/notifications/` (api, InboxButton), `src/shared/ui/Avatar.tsx` (presence dot),
  `src/features/messaging/{useReadTracker,useTyping,mentions}.ts`, `components/MessageBody.tsx`.
- Friends page has an Online tab; MemberList, DmSidebar and friends use `Avatar` with presence.

## Files Touched
- `src/shared/realtime/{RealtimeClient.ts,context.ts}`, `src/shared/ui/Avatar.tsx`
- `src/features/notifications/**`, `src/features/social/{useUserHints.ts,FriendsPage.tsx,components/DmSidebar.tsx}`
- `src/features/community/{AppLayout.tsx,components/ServerRail.tsx,components/ChannelSidebar.tsx,components/MemberList.tsx,community.css}`
- `src/features/messaging/{ChannelChat.tsx,components/Composer.tsx,components/MessageItem.tsx,messaging.css}`
- `src/test/server.ts`, `src/shared/api/schema.d.ts`

## Key Decisions
- Unread state always comes from REST; socket frames only trigger refetches (debounced for activity).
- Accessible names of rail/channel links stay the plain name; counts are in titles/badge labels.

## Validation
- `npm run typecheck`, `npm run lint`, `npm run build`: PASS
- `npm test`: PASS (71 tests)
- UI/server check: NO - user tests the running app.

## Blockers / Notes for Next Agent
- 4c: rate limiting (429 + Retry-After in the UI), Redis outage policy.
