import { ArrowLeft, Link2, Unlink } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { useProviders, useSession } from '@/features/auth/api'
import { messageForCode, messageForError } from '@/shared/api/messages'
import { useLinkIdentity, useUnlinkIdentity } from './api'
import { UsernameForm } from './UsernameForm'
import './settings.css'

const PROVIDER_LABELS: Record<string, string> = { google: 'Google' }

export function Component() {
  const { data: user } = useSession()
  const providers = useProviders()
  const link = useLinkIdentity()
  const unlink = useUnlinkIdentity()
  const [searchParams] = useSearchParams()

  if (!user) return null

  const redirectError = messageForCode(searchParams.get('error'))
  const actionError = link.error ?? unlink.error
  const message = actionError ? messageForError(actionError) : redirectError

  return (
    <div className="space-shell">
      <header className="space-header">
        <Link className="space-logout" to="/app">
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
          Back
        </Link>
      </header>

      <main className="space-content settings">
        <p className="space-eyebrow">Settings</p>
        <h2 className="settings-heading">Profile</h2>
        <UsernameForm current={user.username} />

        <h1>Sign-in methods</h1>
        <p className="space-account">{user.email}</p>

        <ul className="settings-list">
          <li>
            <span>Password</span>
            <span className="settings-status">{user.hasPassword ? 'Set' : 'Not set'}</span>
          </li>
          {(providers.data ?? []).map((provider) => {
            const linked = user.identities.some((identity) => identity.provider === provider.id)
            const isOnlyMethod = linked && !user.hasPassword && user.identities.length === 1
            const label = PROVIDER_LABELS[provider.id] ?? provider.id
            return (
              <li key={provider.id}>
                <span>{label}</span>
                {linked ? (
                  <button
                    type="button"
                    className="space-logout"
                    disabled={isOnlyMethod || unlink.isPending}
                    title={isOnlyMethod ? 'This is your only way to sign in' : undefined}
                    onClick={() => unlink.mutate(provider.id)}
                  >
                    <Unlink size={16} strokeWidth={1.5} aria-hidden="true" /> Unlink {label}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="space-logout"
                    disabled={link.isPending}
                    onClick={() => link.mutate(provider.id)}
                  >
                    <Link2 size={16} strokeWidth={1.5} aria-hidden="true" /> Link {label}
                  </button>
                )}
              </li>
            )
          })}
        </ul>

        <p className="settings-message" role="alert" aria-live="polite">{message}</p>
      </main>
    </div>
  )
}
