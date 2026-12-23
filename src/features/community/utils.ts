import type { CSSProperties } from 'react'

/** First letters of the first two words, like Discord's server icons. */
export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('')

/** A stable hue per name so each person keeps the same avatar colour everywhere. */
export function avatarStyle(name: string) {
  let hash = 0
  for (const char of name) hash = (hash * 31 + char.codePointAt(0)!) | 0
  return { '--avatar-hue': String(Math.abs(hash) % 360) } as CSSProperties
}

/** Mirrors the backend normalisation so users see the final channel name while typing. */
export const previewChannelName = (raw: string) =>
  raw.trim().toLowerCase().replace(/\s+/g, '-').replace(/-{2,}/g, '-')

export const inviteUrl = (token: string) => `${window.location.origin}/invite/${token}`

/** Accepts a full invite URL or a bare token. */
export function tokenFromInput(input: string): string | null {
  const value = input.trim()
  const match = value.match(/\/invite\/([A-Za-z0-9_-]+)/)
  if (match) return match[1]
  return /^[A-Za-z0-9_-]{16,64}$/.test(value) ? value : null
}
