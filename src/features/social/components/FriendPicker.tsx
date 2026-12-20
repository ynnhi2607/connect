import type { UserSummary } from '../api'

/** Checkbox list of friends, used to start or extend a group conversation. */
export function FriendPicker({ friends, selected, onToggle }: {
  friends: UserSummary[]
  selected: Set<string>
  onToggle: (userId: string) => void
}) {
  if (friends.length === 0) return <p className="dm-empty">Add some friends first.</p>
  return (
    <ul className="friend-picker">
      {friends.map((friend) => (
        <li key={friend.id}>
          <label>
            <input type="checkbox" checked={selected.has(friend.id)} onChange={() => onToggle(friend.id)} />
            <span>{friend.displayName}</span>
            <span className="friend-username">@{friend.username}</span>
          </label>
        </li>
      ))}
    </ul>
  )
}
