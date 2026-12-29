import { Hash, Volume2 } from 'lucide-react'
import { Navigate, useParams } from 'react-router'
import { ChannelChat } from '@/features/messaging/ChannelChat'
import { VoiceStage } from '@/features/voice/components/VoiceStage'
import { isApiError } from '@/shared/api/problem'
import { messageForError } from '@/shared/api/messages'
import { useServer } from './api'
import { ChannelSidebar } from './components/ChannelSidebar'
import { MemberList } from './components/MemberList'
import { MobileNavButton } from './components/MobileNavButton'

/** /app/servers/:serverId[/channels/:channelId] */
export function Component() {
  const { serverId = '', channelId } = useParams()
  const server = useServer(serverId)

  if (server.isPending) return <div className="server-loading" role="status">Loading server…</div>
  if (server.isError) {
    // Not a member any more (left, removed, deleted): go back to the server list.
    if (isApiError(server.error, 404)) return <Navigate to="/app" replace />
    return <div className="server-loading" role="alert">{messageForError(server.error)}</div>
  }

  const channels = server.data.channels
  const channel = channels.find((candidate) => candidate.id === channelId)
  if (!channel) {
    const first = channels.find((candidate) => candidate.kind === 'TEXT') ?? channels[0]
    return first ? <Navigate to={`/app/servers/${serverId}/channels/${first.id}`} replace /> : null
  }

  return (
    <>
      <ChannelSidebar server={server.data} />
      <main className="channel-view" aria-labelledby="channel-title">
        <header className="channel-header">
          <MobileNavButton />
          {channel.kind === 'VOICE' ? <Volume2 size={20} aria-hidden="true" /> : <Hash size={20} aria-hidden="true" />}
          <h1 id="channel-title">{channel.name ?? ''}</h1>
        </header>
        {channel.kind === 'VOICE' ? (
          <VoiceStage serverId={serverId} channel={channel} />
        ) : (
          <ChannelChat key={channel.id} channelId={channel.id} serverId={serverId} channelName={channel.name ?? ''}
            myRole={server.data.myRole} />
        )}
      </main>
      <MemberList serverId={serverId} myRole={server.data.myRole} />
    </>
  )
}
