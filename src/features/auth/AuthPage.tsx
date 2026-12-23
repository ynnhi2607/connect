import { useEffect, useState } from 'react'
import { ArrowLeft, Sparkles } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { isApiError } from '@/shared/api/problem'
import { useLogin, useProviders, useRegister } from './api'
import { messageForCode, messageForError } from '@/shared/api/messages'
import AuthHero from './components/AuthHero'
import AuthPanel, { type AuthMode, type AuthValues } from './components/AuthPanel'
import OceanBackdrop from './components/OceanBackdrop'
import './auth.css'

export function Component() {
  const location = useLocation()
  // "Get started" links pass { mode: 'register' } so the visitor lands on the sign-up tab.
  const [mode, setMode] = useState<AuthMode>(() =>
    (location.state as { mode?: AuthMode } | null)?.mode === 'register' ? 'register' : 'login')
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const providers = useProviders()
  const login = useLogin()
  const register = useRegister()
  const active = mode === 'login' ? login : register

  // Errors coming back from the Google redirect arrive as ?error=<code>.
  const redirectError = messageForCode(searchParams.get('error'))

  useEffect(() => {
    const previous = document.title
    document.title = 'ConnectSpace | Return to your people'
    return () => {
      document.title = previous
    }
  }, [])

  function handleModeChange(next: AuthMode) {
    setMode(next)
    login.reset()
    register.reset()
  }

  function handleSubmit(values: AuthValues) {
    if (searchParams.has('error')) setSearchParams({}, { replace: true })
    const redirectTo = (location.state as { from?: string } | null)?.from ?? '/app'
    const onSuccess = () => navigate(redirectTo, { replace: true })
    if (mode === 'login') {
      login.mutate({ email: values.email, password: values.password }, { onSuccess })
    } else {
      register.mutate(values, { onSuccess })
    }
  }

  const message = active.error ? messageForError(active.error) : redirectError
  const fieldErrors = isApiError(active.error) ? active.error.fieldErrors : {}

  return (
    <main className="auth-shell">
      <div className="auth-ocean-image" aria-hidden="true" />
      <OceanBackdrop />

      <header className="auth-nav">
        <Link className="auth-brand" to="/" aria-label="ConnectSpace home">
          <Sparkles size={20} strokeWidth={1.8} aria-hidden="true" /> ConnectSpace
        </Link>
        <Link className="back-link" to="/" aria-label="Back to home">
          <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" /> <span>Back to home</span>
        </Link>
      </header>

      <section className="auth-stage">
        <AuthHero />
        <AuthPanel
          mode={mode}
          isSubmitting={active.isPending}
          message={message}
          fieldErrors={fieldErrors}
          providers={providers.data ?? []}
          onModeChange={handleModeChange}
          onSubmit={handleSubmit}
        />
      </section>

      <footer className="auth-footer"><span>A little less alone.</span><span>ConnectSpace</span></footer>
    </main>
  )
}
