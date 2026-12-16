import { Shield, ShieldOff, UserMinus } from 'lucide-react'
import { useSession } from '@/features/auth/api'
import { messageForError } from '@/shared/api/messages'
import { type MemberView, outranks, type ServerRole, useChangeRole, useMembers, useRemoveMember } from '../api'
import { initials } from '../utils'

const GROUPS: { role: ServerRole; label: string }[] = [
  { role: 'OWNER', label: 'Owner' },
  { role: 'MODERATOR', label: 'Moderators' },
  { role: 'MEMBER', label: 'Members' },
]

export function MemberList({ serverId, myRole }: { serverId: string; myRole: ServerRole }) {
  const members = useMembers(serverId)
  const { data: me } = useSession()
  const changeRole = useChangeRole(serverId)
  const removeMember = useRemoveMember(serverId)
  const error = changeRole.error ?? removeMember.error

  function actions(member: MemberView) {
    if (member.userId === me?.id || !outranks(myRole, member.role)) return null
    return (
      <span className="member-actions">
        {myRole === 'OWNER' ? (
          member.role === 'MODERATOR' ? (
            <button type="button" className="icon-button" title="Make member" aria-label={`Make ${member.displayName} a member`}
              onClick={() => changeRole.mutate({ userId: member.userId, role: 'MEMBER' })}>
              <ShieldOff size={14} aria-hidden="true" />
            </button>
          ) : (
            <button type="button" className="icon-button" title="Make moderator"
              aria-label={`Make ${member.displayName} a moderator`}
              onClick={() => changeRole.mutate({ userId: member.userId, role: 'MODERATOR' })}>
              <Shield size={14} aria-hidden="true" />
            </button>
          )
        ) : null}
        <button type="button" className="icon-button icon-button-danger" title="Remove from server"
          aria-label={`Remove ${member.displayName}`} onClick={() => removeMember.mutate(member.userId)}>
          <UserMinus size={14} aria-hidden="true" />
        </button>
      </span>
    )
  }

  return (
    <aside className="member-list" aria-label="Members">
      {error ? <p className="member-error" role="alert">{messageForError(error)}</p> : null}
      {GROUPS.map(({ role, label }) => {
        const group = (members.data ?? []).filter((member) => member.role === role)
        if (group.length === 0) return null
        return (
          <section key={role}>
            <h3 className="member-group-title">{label} — {group.length}</h3>
            <ul>
              {group.map((member) => (
                <li key={member.userId} className="member-row">
                  <span className="avatar" aria-hidden="true">{initials(member.displayName)}</span>
                  <span className="member-name">{member.displayName}</span>
                  {actions(member)}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </aside>
  )
}
