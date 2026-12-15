import { type FormEvent, type ReactNode, useState } from 'react'
import { ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, User } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export type AuthMode = 'login' | 'register'

export type AuthValues = {
  displayName: string
  email: string
  password: string
}

type Provider = { id: string; authorizationUrl: string }

type AuthPanelProps = {
  mode: AuthMode
  isSubmitting: boolean
  message: string | null
  fieldErrors: Partial<Record<keyof AuthValues, string>>
  providers: Provider[]
  onModeChange: (mode: AuthMode) => void
  onSubmit: (values: AuthValues) => void
}

const EMPTY: AuthValues = { displayName: '', email: '', password: '' }

function AuthPanel({ mode, isSubmitting, message, fieldErrors, providers, onModeChange, onSubmit }: AuthPanelProps) {
  const [values, setValues] = useState<AuthValues>(EMPTY)
  const [showPassword, setShowPassword] = useState(false)
  const google = providers.find((provider) => provider.id === 'google')

  function update(field: keyof AuthValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSubmit(values)
  }

  return (
    <div className="auth-card">
      <div className="card-header">
        <p className="eyebrow">A LITTLE LIGHT, KEPT SAFE</p>
        <h2>{mode === 'login' ? <>Enter your<br /><em>quiet space.</em></> : <>Begin a<br /><em>deeper connection.</em></>}</h2>
        <p className="card-support">
          {mode === 'login' ? 'Sign in to continue where you left off.' : 'Create a place for the thoughts that matter.'}
        </p>
      </div>

      <div className="mode-switch" role="tablist" aria-label="Sign in or create an account">
        {(['login', 'register'] as const).map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            className={mode === value ? 'active' : ''}
            onClick={() => onModeChange(value)}
          >
            {value === 'login' ? 'Sign in' : 'Sign up'}
          </button>
        ))}
      </div>

      {google ? (
        <>
          {/* Full-page navigation: the OAuth flow runs through the backend and Google. */}
          <a className="google-action" href={google.authorizationUrl}>
            <GoogleMark />
            Continue with Google
          </a>
          <p className="auth-divider"><span>or with email</span></p>
        </>
      ) : null}

      <form key={mode} className="auth-form" onSubmit={handleSubmit}>
        {mode === 'register' ? (
          <Field label="Name" error={fieldErrors.displayName}>
            <User aria-hidden="true" />
            <Input
              required
              maxLength={80}
              autoComplete="name"
              value={values.displayName}
              aria-invalid={Boolean(fieldErrors.displayName)}
              onChange={(event) => update('displayName', event.target.value)}
              placeholder="How should we call you?"
            />
          </Field>
        ) : null}

        <Field label="Email" error={fieldErrors.email}>
          <Mail aria-hidden="true" />
          <Input
            required
            type="email"
            maxLength={254}
            autoComplete="email"
            value={values.email}
            aria-invalid={Boolean(fieldErrors.email)}
            onChange={(event) => update('email', event.target.value)}
            placeholder="you@example.com"
          />
        </Field>

        <Field label="Password" error={fieldErrors.password}>
          <LockKeyhole aria-hidden="true" />
          <Input
            required
            type={showPassword ? 'text' : 'password'}
            minLength={mode === 'register' ? 8 : undefined}
            maxLength={72}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={values.password}
            aria-invalid={Boolean(fieldErrors.password)}
            onChange={(event) => update('password', event.target.value)}
            placeholder={mode === 'register' ? 'At least 8 characters' : 'Your password'}
          />
          <button
            className="password-toggle"
            type="button"
            onClick={() => setShowPassword((current) => !current)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            title={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff /> : <Eye />}
          </button>
        </Field>

        <p className={`form-message${message ? ' error' : ''}`} role="alert" aria-live="polite">
          {message}
        </p>

        <Button className="primary-action" type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <><LoaderCircle className="button-spinner" aria-hidden="true" /> Connecting…</>
          ) : mode === 'login' ? (
            <>Find your connection <ArrowRight aria-hidden="true" /></>
          ) : (
            <>Create your space <ArrowRight aria-hidden="true" /></>
          )}
        </Button>
      </form>
    </div>
  )
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      <div className="input-wrap">{children}</div>
      {error ? <small className="field-error">{error}</small> : null}
    </label>
  )
}

/** Google's standard multicolour "G", as required by its sign-in branding guidelines. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

export default AuthPanel
