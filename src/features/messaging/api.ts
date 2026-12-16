import { type InfiniteData, infiniteQueryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'
import { api, type Schemas } from '@/shared/api/client'

export type MessageView = Schemas['MessageView']
export type MessagePage = Schemas['MessagePage']
export type HistoryData = InfiniteData<MessagePage, unknown>

export const PAGE_SIZE = 50
export const MAX_MESSAGE_LENGTH = 4000

export const messagesKey = (channelId: string) => ['channels', channelId, 'messages'] as const

/** Sequences are decimal strings (may exceed 2^53); compare them as BigInt. */
export const seqOf = (message: MessageView) => BigInt(message.seq)

/**
 * History as an infinite query: page 0 is the latest page, each next page is older. Pages are
 * individually oldest-first, as returned by the API.
 */
export const historyQuery = (channelId: string) =>
  infiniteQueryOptions({
    queryKey: messagesKey(channelId),
    queryFn: async ({ pageParam }) =>
      (
        await api.GET('/api/v1/channels/{channelId}/messages', {
          params: { path: { channelId }, query: { limit: PAGE_SIZE, before: pageParam ? Number(pageParam) : undefined } },
        })
      ).data!,
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => (page.hasMore ? page.nextBefore : undefined),
    staleTime: Infinity,
  })

/** All loaded messages, oldest first, without duplicates. */
export function flatten(data: HistoryData | undefined): MessageView[] {
  if (!data) return []
  const seen = new Set<string>()
  const messages: MessageView[] = []
  for (const page of [...data.pages].reverse()) {
    for (const message of page.messages) {
      if (!seen.has(message.id)) {
        seen.add(message.id)
        messages.push(message)
      }
    }
  }
  return messages
}

/** Whether two snapshots of the same message differ in anything visible. */
const changed = (a: MessageView, b: MessageView) =>
  a.version !== b.version || JSON.stringify(a.reactions) !== JSON.stringify(b.reactions)

/**
 * Applies committed server state to the cache: known messages are replaced when they changed (edits,
 * deletions, reactions), unknown ones are inserted into the latest page in sequence order. Returns the
 * same object when nothing changed, so React Query does not re-render.
 */
export function mergeIntoLatest(data: HistoryData | undefined, incoming: MessageView[]): HistoryData | undefined {
  if (!data || data.pages.length === 0 || incoming.length === 0) return data
  const byId = new Map(incoming.map((message) => [message.id, message]))
  let touched = false
  const pages = data.pages.map((page) => {
    let pageTouched = false
    const messages = page.messages.map((message) => {
      const update = byId.get(message.id)
      byId.delete(message.id)
      if (update && changed(message, update)) {
        pageTouched = true
        return update
      }
      return message
    })
    touched ||= pageTouched
    return pageTouched ? { ...page, messages } : page
  })
  const fresh = [...byId.values()]
  if (fresh.length === 0) return touched ? { ...data, pages } : data
  const [latest, ...older] = pages
  const merged = [...latest.messages, ...fresh].sort((a, b) => (seqOf(a) < seqOf(b) ? -1 : seqOf(a) > seqOf(b) ? 1 : 0))
  return { ...data, pages: [{ ...latest, messages: merged }, ...older] }
}

export type PendingMessage = {
  /** Idempotency key: generated once per message and reused for every retry. */
  key: string
  body: string
  status: 'sending' | 'failed'
  error?: unknown
}

/**
 * Client-side outbox with optimistic rendering. A message is shown immediately as "sending"; once the
 * server commits it, it moves into the history cache. Failures (including timeouts, where the outcome
 * is unknown) keep the same idempotency key, so "Retry" can never post twice.
 */
export function useMessageOutbox(channelId: string) {
  const queryClient = useQueryClient()
  const [pending, setPending] = useState<PendingMessage[]>([])

  const deliver = useCallback(
    async (key: string, body: string) => {
      setPending((current) => current.map((m) => (m.key === key ? { ...m, status: 'sending', error: undefined } : m)))
      try {
        const { data } = await api.POST('/api/v1/channels/{channelId}/messages', {
          params: { path: { channelId }, header: { 'Idempotency-Key': key } },
          body: { body },
        })
        queryClient.setQueryData<HistoryData>(messagesKey(channelId), (current) => mergeIntoLatest(current, [data!]))
        setPending((current) => current.filter((m) => m.key !== key))
      } catch (error) {
        setPending((current) => current.map((m) => (m.key === key ? { ...m, status: 'failed', error } : m)))
      }
    },
    [channelId, queryClient],
  )

  const send = useCallback(
    (body: string) => {
      const key = crypto.randomUUID()
      setPending((current) => [...current, { key, body, status: 'sending' }])
      void deliver(key, body)
    },
    [deliver],
  )

  const retry = useCallback(
    (key: string) => {
      const message = pending.find((m) => m.key === key)
      if (message) void deliver(key, message.body)
    },
    [deliver, pending],
  )

  const discard = useCallback((key: string) => setPending((current) => current.filter((m) => m.key !== key)), [])

  return { pending, send, retry, discard }
}

/**
 * Stop-gap until the realtime gateway (phase 2): while the tab is visible, fetch the latest page every
 * few seconds and merge anything new. If more than a page arrived in between, reload the history.
 */
export function useLatestMessagesPolling(channelId: string, intervalMs = 4000) {
  const queryClient = useQueryClient()

  useEffect(() => {
    let cancelled = false
    async function poll() {
      if (document.visibilityState !== 'visible') return
      const current = queryClient.getQueryData<HistoryData>(messagesKey(channelId))
      if (!current) return
      const { data } = await api.GET('/api/v1/channels/{channelId}/messages', {
        params: { path: { channelId }, query: { limit: PAGE_SIZE } },
      })
      if (cancelled || !data) return
      const newestKnown = flatten(current).at(-1)
      const oldestFetched = data.messages[0]
      if (newestKnown && oldestFetched && data.hasMore && seqOf(oldestFetched) > seqOf(newestKnown)) {
        await queryClient.resetQueries({ queryKey: messagesKey(channelId) })
        return
      }
      queryClient.setQueryData<HistoryData>(messagesKey(channelId), (latest) => mergeIntoLatest(latest, data.messages))
    }
    const timer = window.setInterval(() => void poll().catch(() => undefined), intervalMs)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [channelId, intervalMs, queryClient])
}

const idempotencyKey = () => ({ 'Idempotency-Key': crypto.randomUUID() })

/**
 * Edit, delete and reaction mutations. Each user action gets its own idempotency key; the server
 * returns the message's new state, which replaces the cached copy.
 */
export function useMessageActions(channelId: string) {
  const queryClient = useQueryClient()
  const apply = (message: MessageView) =>
    queryClient.setQueryData<HistoryData>(messagesKey(channelId), (current) => mergeIntoLatest(current, [message]))
  const path = (message: MessageView) => ({ channelId, messageId: message.id })

  const edit = useMutation({
    mutationFn: async ({ message, body }: { message: MessageView; body: string }) =>
      (
        await api.PATCH('/api/v1/channels/{channelId}/messages/{messageId}', {
          params: { path: path(message), header: { ...idempotencyKey(), 'If-Match': `"${message.version}"` } },
          body: { body },
        })
      ).data!,
    onSuccess: apply,
  })

  const remove = useMutation({
    mutationFn: async (message: MessageView) =>
      (
        await api.DELETE('/api/v1/channels/{channelId}/messages/{messageId}', {
          params: { path: path(message), header: idempotencyKey() },
        })
      ).data!,
    onSuccess: apply,
  })

  /** Desired state: present=true adds the caller's reaction, false removes it. */
  const react = useMutation({
    mutationFn: async ({ message, emoji, present }: { message: MessageView; emoji: string; present: boolean }) => {
      const params = { path: { ...path(message), emoji }, header: idempotencyKey() }
      const url = '/api/v1/channels/{channelId}/messages/{messageId}/reactions/{emoji}' as const
      return (present ? await api.PUT(url, { params }) : await api.DELETE(url, { params })).data!
    },
    onSuccess: apply,
  })

  return { edit, remove, react, reload: () => queryClient.invalidateQueries({ queryKey: messagesKey(channelId) }) }
}
