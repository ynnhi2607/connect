import { avatarStyle, initials } from '@/features/community/utils'
import { usePresence } from '@/shared/realtime/context'

/** Initials avatar; with a userId it also shows a live presence dot. */
export function Avatar({ name, userId, small = false, className = '' }: {
  name: string
  userId?: string
  small?: boolean
  className?: string
}) {
  const presence = usePresence(userId)
  return (
    <span className={`avatar${small ? ' avatar-small' : ''} ${className}`.trim()} style={avatarStyle(name)} aria-hidden="true">
      {initials(name)}
      {presence ? <span className={`presence-dot presence-${presence}`} /> : null}
    </span>
  )
}

/** Screen-reader text for a person's presence, next to their name. */
export function PresenceLabel({ userId }: { userId: string }) {
  const presence = usePresence(userId)
  return presence ? <span className="sr-only">, {presence}</span> : null
}
