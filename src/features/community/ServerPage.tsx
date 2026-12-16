import { Hash } from 'lucide-react'
import { Navigate, useParams } from 'react-router'
import { isApiError } from '@/shared/api/problem'
import { messageForError } from '@/shared/api/messages'
import { useServer } from './api'
import { ChannelSidebar } from './components/ChannelSidebar'
import { MemberList } from './components/MemberList'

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
    return channels[0] ? <Navigate to={`/app/servers/${serverId}/channels/${channels[0].id}`} replace /> : null
  }

  return (
    <>
      <ChannelSidebar server={server.data} />
      <main className="channel-view" aria-labelledby="channel-title">
        <header className="channel-header">
          <Hash size={20} aria-hidden="true" />
          <h1 id="channel-title">{channel.name}</h1>
        </header>
        <section className="channel-body">
          <div className="channel-welcome">
            <span className="channel-welcome-icon" aria-hidden="true"><Hash size={32} /></span>
            <h2>Welcome to #{channel.name}!</h2>
            <p>This is the start of the #{channel.name} channel. Messages arrive in the next release.</p>
          </div>
        </section>
        <footer className="composer">
          <input disabled placeholder={`Message #${channel.name}`} aria-label={`Message #${channel.name}`} />
        </footer>
      </main>
      <MemberList serverId={serverId} myRole={server.data.myRole} />
    </>
  )
}
