import { type ReactNode, useState } from 'react'
import { avatarStyle, initials } from '@/features/community/utils'
import { usePresence } from '@/shared/realtime/context'

/** Users we already know have no picture, so lists do not ask again on every render (retry later). */
const missing = new Map<string, number>()
const RETRY_MISSING_MS = 2 * 60_000

function hasNoPicture(key: string) {
  const since = missing.get(key)
  return since !== undefined && Date.now() - since < RETRY_MISSING_MS
}

/** URL of a user's profile picture; the version (when known) busts the cache after an upload. */
const avatarUrl = (userId: string, version?: number | null) =>
  `/api/v1/users/${userId}/avatar${version ? `?v=${version}` : ''}`

/**
 * Round avatar: the profile picture when the user has one, otherwise coloured initials.
 * userId also shows a live presence dot (pass it only where presence may be shown);
 * photoOf loads the picture without presence.
 */
export function Avatar({ name, userId, photoOf, version, small = false, className = '', children }: {
  name: string
  userId?: string
  photoOf?: string
  version?: number | null
  small?: boolean
  className?: string
  children?: ReactNode
}) {
  const presence = usePresence(userId)
  const owner = photoOf ?? userId
  const key = `${owner}:${version ?? ''}`
  const [failed, setFailed] = useState<string | null>(null)
  const showPhoto = owner && version !== null && failed !== key && !hasNoPicture(key)

  return (
    <span className={`avatar${small ? ' avatar-small' : ''} ${className}`.trim()} style={avatarStyle(name)} aria-hidden="true">
      {initials(name)}
      {showPhoto ? (
        <img className="avatar-photo" src={avatarUrl(owner, version)} alt="" loading="lazy" decoding="async"
          onError={() => {
            missing.set(key, Date.now())
            setFailed(key)
          }} />
      ) : null}
      {presence ? <span className={`presence-dot presence-${presence}`} /> : null}
      {children}
    </span>
  )
}

/** Screen-reader text for a person's presence, next to their name. */
export function PresenceLabel({ userId }: { userId: string }) {
  const presence = usePresence(userId)
  return presence ? <span className="sr-only">, {presence}</span> : null
}
