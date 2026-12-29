import { type ChangeEvent, useRef, useState } from 'react'
import { AlertCircle, Camera, Trash2 } from 'lucide-react'
import { messageForError } from '@/shared/api/messages'
import { Avatar } from '@/shared/ui/Avatar'
import { useChangeAvatar, useRemoveAvatar } from './api'
import { MAX_SOURCE_BYTES, resizeAvatar } from './resizeAvatar'

type Props = { userId: string; name: string; version: number | null }

/** Large avatar with "Change picture" and "Remove"; the picture is cropped and shrunk in the browser. */
export function AvatarPicker({ userId, name, version }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const change = useChangeAvatar()
  const remove = useRemoveAvatar()
  const [localError, setLocalError] = useState<string | null>(null)
  const busy = change.isPending || remove.isPending
  const error = localError ?? (change.error ? messageForError(change.error) : remove.error ? messageForError(remove.error) : null)

  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setLocalError(null)
    change.reset()
    remove.reset()
    if (!file.type.startsWith('image/') || file.size > MAX_SOURCE_BYTES) {
      setLocalError('Choose an image file (PNG, JPEG, WebP…) under 15 MB.')
      return
    }
    try {
      change.mutate(await resizeAvatar(file))
    } catch {
      setLocalError('That image could not be read. Try another one.')
    }
  }

  return (
    <div className="avatar-picker">
      <button type="button" className="avatar-picker-preview" onClick={() => input.current?.click()} disabled={busy}
        aria-label="Change profile picture">
        <Avatar name={name} photoOf={userId} version={version} className="avatar-large" />
        <span className="avatar-picker-overlay" aria-hidden="true"><Camera /></span>
      </button>
      <div className="avatar-picker-actions">
        <button type="button" className="btn btn-sm" onClick={() => input.current?.click()} disabled={busy}>
          <Camera aria-hidden="true" /> {change.isPending ? 'Uploading…' : 'Change picture'}
        </button>
        {version ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => remove.mutate()} disabled={busy}>
            <Trash2 aria-hidden="true" /> Remove
          </button>
        ) : null}
        <input ref={input} type="file" accept="image/*" hidden onChange={(event) => void pick(event)} />
        <p className="feedback feedback-error" role="status">
          {error ? <><AlertCircle aria-hidden="true" />{error}</> : null}
        </p>
      </div>
    </div>
  )
}
