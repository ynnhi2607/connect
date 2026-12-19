import { MessageCircle, Shield, ShieldOff, UserMinus, UserPlus } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useSession } from '@/features/auth/api'
import { useOpenDm, useSetRelationship } from '@/features/social/api'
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
  const openDm = useOpenDm()
  const addFriend = useSetRelationship()
  const navigate = useNavigate()
  const error = changeRole.error ?? removeMember.error ?? openDm.error ?? addFriend.error

  function message(userId: string) {
    openDm.mutate(userId, { onSuccess: (dm) => navigate(`/app/dms/${dm.id}`) })
  }

  function actions(member: MemberView) {
    if (member.userId === me?.id) return null
    const name = member.displayName
    return (
      <span className="member-actions">
        <button type="button" className="icon-button" title="Message" aria-label={`Message ${name}`}
          onClick={() => message(member.userId)}>
          <MessageCircle size={14} aria-hidden="true" />
        </button>
        <button type="button" className="icon-button" title="Add friend" aria-label={`Add ${name} as a friend`}
          onClick={() => addFriend.mutate({ userId: member.userId, type: 'FRIEND' })}>
          <UserPlus size={14} aria-hidden="true" />
        </button>
        {outranks(myRole, member.role) ? moderation(member) : null}
      </span>
    )
  }

  function moderation(member: MemberView) {
    return (
      <>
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
      </>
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
