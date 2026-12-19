import { useState } from 'react'
import { AtSign, Bell } from 'lucide-react'
import { useNavigate } from 'react-router'
import { messageForError } from '@/shared/api/messages'
import { Modal } from '@/shared/ui/Modal'
import { badgeCount, type NotificationView, useMarkAllNotificationsRead, useNotifications } from './api'

const timeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function linkFor(notification: NotificationView) {
  return notification.serverId
    ? `/app/servers/${notification.serverId}/channels/${notification.channelId}`
    : `/app/dms/${notification.channelId}`
}

/** Mentions inbox in the server rail: a badge with unread mentions, the list in a dialog. */
export function InboxButton() {
  const [open, setOpen] = useState(false)
  const notifications = useNotifications()
  const markAll = useMarkAllNotificationsRead()
  const navigate = useNavigate()
  const unread = notifications.data?.unreadCount ?? 0

  function go(notification: NotificationView) {
    setOpen(false)
    navigate(linkFor(notification))
  }

  return (
    <>
      <button type="button" className="server-icon server-icon-inbox" onClick={() => setOpen(true)}
        aria-label={unread ? `Inbox, ${unread} unread mentions` : 'Inbox'} title="Inbox">
        <Bell size={20} aria-hidden="true" />
        {unread ? <span className="rail-badge" aria-hidden="true">{badgeCount(unread)}</span> : null}
      </button>
      <Modal open={open} onOpenChange={setOpen} title="Inbox" description="Messages that mention you.">
        <div className="modal-form">
          {notifications.isError ? <p className="modal-error" role="alert">{messageForError(notifications.error)}</p> : null}
          {notifications.data?.notifications.length === 0 ? <p className="dm-empty">Nothing here yet.</p> : null}
          <ul className="inbox-list">
            {(notifications.data?.notifications ?? []).map((notification) => (
              <li key={notification.id}>
                <button type="button" className={`inbox-item${notification.read ? '' : ' inbox-item-unread'}`}
                  onClick={() => go(notification)}>
                  <AtSign size={16} aria-hidden="true" />
                  <span className="inbox-text">
                    <span className="inbox-who">
                      {notification.actor.displayName} mentioned you
                      <time dateTime={notification.createdAt}>{timeFormat.format(new Date(notification.createdAt))}</time>
                    </span>
                    <span className="inbox-excerpt">{notification.excerpt || 'Message deleted'}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="modal-actions">
            <button type="button" className="btn" disabled={!unread || markAll.isPending} onClick={() => markAll.mutate()}>
              Mark all as read
            </button>
          </div>
        </div>
      </Modal>
    </>
  )
}
