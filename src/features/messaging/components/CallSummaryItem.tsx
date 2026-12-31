import { Phone, PhoneMissed, PhoneOff, Video } from 'lucide-react'
import { useSession } from '@/features/auth/api'
import type { MessageView } from '../api'

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })

/** "5 minutes", "1 hour 3 minutes", "42 seconds" */
function lasted(seconds: number) {
  if (seconds < 60) return `${seconds} ${seconds === 1 ? 'second' : 'seconds'}`
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const parts = []
  if (hours) parts.push(`${hours} ${hours === 1 ? 'hour' : 'hours'}`)
  if (minutes) parts.push(`${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`)
  return parts.join(' ')
}

/**
 * A call in the conversation history, like Discord's "started a call that lasted 5 minutes":
 * answered calls show their length, unanswered ones read as missed (or declined) for the other person.
 */
export function CallSummaryItem({ message }: { message: MessageView }) {
  const { data: me } = useSession()
  const call = message.call!
  const mine = message.authorId === me?.id
  const kind = call.video ? 'video call' : 'voice call'
  const date = new Date(message.createdAt)

  let text: string
  let tone: 'ok' | 'missed'
  if (call.outcome === 'COMPLETED') {
    text = `${mine ? 'You' : message.authorName} started a ${kind} that lasted ${lasted(call.durationSeconds ?? 0)}.`
    tone = 'ok'
  } else if (call.outcome === 'DECLINED') {
    text = mine ? `Your ${kind} was declined.` : `You declined a ${kind} from ${message.authorName}.`
    tone = 'missed'
  } else {
    text = mine ? `No answer to your ${kind}.` : `You missed a ${kind} from ${message.authorName}.`
    tone = 'missed'
  }
  const Icon = tone === 'ok' ? (call.video ? Video : Phone) : call.outcome === 'DECLINED' ? PhoneOff : PhoneMissed

  return (
    <li className={`message call-summary call-summary-${tone}`}>
      <span className="call-summary-icon" aria-hidden="true"><Icon size={16} /></span>
      <p className="call-summary-text">
        {text}
        <time dateTime={date.toISOString()}>{timeFormat.format(date)}</time>
      </p>
    </li>
  )
}
