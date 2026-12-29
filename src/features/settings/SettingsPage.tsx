import { AlertCircle, ArrowLeft, Check, KeyRound, Link2, Unlink } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { useProviders, useSession } from '@/features/auth/api'
import { messageForCode, messageForError } from '@/shared/api/messages'
import { useLinkIdentity, useUnlinkIdentity } from './api'
import { AppearanceSection } from './AppearanceSection'
import { AvatarPicker } from './AvatarPicker'
import { DisplayNameForm } from './DisplayNameForm'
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
    <div className="settings-page">
      <header className="settings-topbar">
        <Link className="btn btn-ghost btn-sm" to="/app">
          <ArrowLeft aria-hidden="true" />
          Back to app
        </Link>
      </header>

      <main className="settings-main">
        <div className="settings-intro">
          <h1>Settings</h1>
          <p>Manage your profile and the ways you sign in.</p>
        </div>

        <section className="settings-card" aria-labelledby="settings-profile">
          <div className="settings-card-head">
            <h2 id="settings-profile">Profile</h2>
            <p>Your picture and name are what everyone sees. Friends add you by your username.</p>
          </div>
          <div className="settings-identity">
            <AvatarPicker userId={user.id} name={user.displayName} version={user.avatarVersion ?? null} />
            <span className="settings-identity-text">
              <strong>{user.displayName}</strong>
              <span>@{user.username} · {user.email}</span>
            </span>
          </div>
          <DisplayNameForm current={user.displayName} />
          <UsernameForm current={user.username} />
        </section>

        <AppearanceSection />

        <section className="settings-card" aria-labelledby="settings-sign-in">
          <div className="settings-card-head">
            <h2 id="settings-sign-in">Sign-in methods</h2>
            <p>Keep at least one method so you never lose access.</p>
          </div>

          <ul className="settings-methods">
            <li>
              <span className="settings-method-icon" aria-hidden="true"><KeyRound /></span>
              <span className="settings-method-text">
                <strong>Password</strong>
                <span>Email and password</span>
              </span>
              <span className={`pill${user.hasPassword ? ' pill-success' : ''}`}>
                {user.hasPassword ? <><Check size={13} aria-hidden="true" /> Set</> : 'Not set'}
              </span>
            </li>
            {(providers.data ?? []).map((provider) => {
              const linked = user.identities.some((identity) => identity.provider === provider.id)
              const isOnlyMethod = linked && !user.hasPassword && user.identities.length === 1
              const label = PROVIDER_LABELS[provider.id] ?? provider.id
              return (
                <li key={provider.id}>
                  <span className="settings-method-icon settings-method-brand" aria-hidden="true">
                    {label.charAt(0)}
                  </span>
                  <span className="settings-method-text">
                    <strong>{label}</strong>
                    <span>
                      {isOnlyMethod ? 'Your only way to sign in' : linked ? 'Connected' : 'Not connected'}
                    </span>
                  </span>
                  {linked ? (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={isOnlyMethod || unlink.isPending}
                      title={isOnlyMethod ? 'This is your only way to sign in' : undefined}
                      onClick={() => unlink.mutate(provider.id)}
                    >
                      <Unlink aria-hidden="true" /> Unlink {label}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={link.isPending}
                      onClick={() => link.mutate(provider.id)}
                    >
                      <Link2 aria-hidden="true" /> Link {label}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>

          <p className="feedback feedback-error" role="alert" aria-live="polite">
            {message ? <><AlertCircle aria-hidden="true" />{message}</> : null}
          </p>
        </section>
      </main>
    </div>
  )
}
