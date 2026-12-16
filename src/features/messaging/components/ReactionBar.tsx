import type { MessageView } from '../api'

type Props = { reactions: MessageView['reactions']; onToggle: (emoji: string, present: boolean) => void }

/** Reaction chips; pressing one sets the caller's reaction to the opposite of its current state. */
export function ReactionBar({ reactions, onToggle }: Props) {
  if (reactions.length === 0) return null
  return (
    <div className="reaction-bar">
      {reactions.map((reaction) => (
        <button
          key={reaction.emoji}
          type="button"
          className={`reaction-chip${reaction.me ? ' reaction-chip-mine' : ''}`}
          aria-pressed={reaction.me}
          aria-label={`${reaction.emoji} ${reaction.count}, ${reaction.me ? 'remove your reaction' : 'add your reaction'}`}
          onClick={() => onToggle(reaction.emoji, !reaction.me)}
        >
          <span aria-hidden="true">{reaction.emoji}</span>
          <span className="reaction-count" aria-hidden="true">{reaction.count}</span>
        </button>
      ))}
    </div>
  )
}
