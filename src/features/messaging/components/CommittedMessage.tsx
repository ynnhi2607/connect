import { useState } from 'react'
import { Menu } from '@base-ui/react/menu'
import { Pencil, SmilePlus, Trash2 } from 'lucide-react'
import { isApiError } from '@/shared/api/problem'
import { messageForError } from '@/shared/api/messages'
import { Modal } from '@/shared/ui/Modal'
import type { MessageView, useMessageActions } from '../api'
import { MessageEditor } from './MessageEditor'
import { MessageItem } from './MessageItem'
import { ReactionBar } from './ReactionBar'
import { CallSummaryItem } from './CallSummaryItem'

const QUICK_REACTIONS = ['👍', '❤️', '😂', '🎉', '😮', '😢', '🔥', '👀']

const editedFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

type Props = {
  message: MessageView
  showHeader: boolean
  canEdit: boolean
  canDelete: boolean
  actions: ReturnType<typeof useMessageActions>
}

/** A committed message with its hover toolbar, inline editing, deletion and reactions. */
export function CommittedMessage({ message, showHeader, canEdit, canDelete, actions }: Props) {
  const [editing, setEditing] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  function save(body: string) {
    if (body === message.body) {
      setEditing(false)
      return
    }
    actions.edit.mutate(
      { message, body },
      {
        onSuccess: () => {
          setEditing(false)
          setEditError(null)
        },
        onError: (error) => {
          if (isApiError(error, 409) && error.code === 'version_conflict') {
            setEditError('Someone changed this message meanwhile. Loaded the latest version; try again.')
            void actions.reload()
          } else {
            setEditError(messageForError(error))
          }
        },
      },
    )
  }

  const react = (emoji: string, present: boolean) => actions.react.mutate({ message, emoji, present })

  // Call summaries are posted by the server: shown as a system line, never edited or reacted to.
  if (message.kind === 'CALL' && message.call && !message.deleted) {
    return <CallSummaryItem message={message} />
  }

  if (message.deleted) {
    return (
      <MessageItem authorName={message.authorName} authorId={message.authorId} createdAt={message.createdAt} body=""
        showHeader={showHeader}>
        <p className="message-deleted">Message deleted</p>
      </MessageItem>
    )
  }

  return (
    <MessageItem
      authorName={message.authorName}
      authorId={message.authorId}
      createdAt={message.createdAt}
      body={editing ? '' : message.body}
      showHeader={showHeader}
      edited={message.editedAt ? editedFormat.format(new Date(message.editedAt)) : undefined}
      toolbar={
        editing ? null : (
          <div className="message-toolbar" role="toolbar" aria-label="Message actions">
            <Menu.Root>
              <Menu.Trigger className="icon-button" aria-label="Add reaction" title="Add reaction">
                <SmilePlus size={16} aria-hidden="true" />
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner sideOffset={4} align="end">
                  <Menu.Popup className="menu-popup emoji-picker">
                    {QUICK_REACTIONS.map((emoji) => {
                      const mine = message.reactions.some((reaction) => reaction.emoji === emoji && reaction.me)
                      return (
                        <Menu.Item key={emoji} className="emoji-option" aria-label={`React with ${emoji}`}
                          onClick={() => react(emoji, !mine)}>
                          {emoji}
                        </Menu.Item>
                      )
                    })}
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
            {canEdit ? (
              <button type="button" className="icon-button" aria-label="Edit message" title="Edit"
                onClick={() => { setEditError(null); setEditing(true) }}>
                <Pencil size={16} aria-hidden="true" />
              </button>
            ) : null}
            {canDelete ? (
              <button type="button" className="icon-button icon-button-danger" aria-label="Delete message"
                title="Delete" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={16} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        )
      }
    >
      {editing ? (
        <MessageEditor initial={message.body} pending={actions.edit.isPending} error={editError} onSave={save}
          onCancel={() => setEditing(false)} />
      ) : null}
      <ReactionBar reactions={message.reactions} onToggle={react} />
      <Modal open={confirmDelete} onOpenChange={setConfirmDelete} title="Delete message?"
        description="It will be removed for everyone. This cannot be undone.">
        <div className="modal-form">
          <blockquote className="delete-preview">{message.body}</blockquote>
          <p className="modal-error" role="alert">{actions.remove.error ? messageForError(actions.remove.error) : null}</p>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => setConfirmDelete(false)}>Cancel</button>
            <button type="button" className="btn btn-danger" disabled={actions.remove.isPending}
              onClick={() => actions.remove.mutate(message, { onSuccess: () => setConfirmDelete(false) })}>
              Delete
            </button>
          </div>
        </div>
      </Modal>
    </MessageItem>
  )
}
