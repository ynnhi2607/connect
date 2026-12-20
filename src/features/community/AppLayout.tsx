import { useEffect } from 'react'
import { Outlet } from 'react-router'
import { CallProvider } from '@/features/calls/CallProvider'
import { useRealtimeWatch, useUserHints } from '@/features/social/useUserHints'
import { VoiceProvider } from '@/features/voice/VoiceProvider'
import { ServerRail } from './components/ServerRail'
import './community.css'

/**
 * Discord-style shell: server rail on the left, home (friends, direct messages) or a server next to it.
 * Calls and voice live here too, so an incoming call rings and voice keeps playing on any page.
 */
export function Component() {
  useUserHints()
  useRealtimeWatch()
  useEffect(() => {
    const previous = document.title
    document.title = 'ConnectSpace'
    return () => {
      document.title = previous
    }
  }, [])

  return (
    <CallProvider>
      <VoiceProvider>
        <div className="app-shell">
          <ServerRail />
          <Outlet />
        </div>
      </VoiceProvider>
    </CallProvider>
  )
}
