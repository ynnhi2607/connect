import { isApiError } from '@/shared/api/problem'

/**
 * User-facing copy for the backend's stable problem codes. Codes are part of the API contract, so
 * the UI never parses free-text `detail` messages.
 */
const MESSAGES: Record<string, string> = {
  invalid_credentials: 'That email and password do not match.',
  email_taken: 'An account with this email already exists. Try signing in instead.',
  password_too_long: 'That password is too long. Use at most 72 bytes.',
  validation_failed: 'Please check the highlighted fields.',
  email_not_verified: 'Google has not verified this email address, so we cannot use it to sign you in.',
  account_exists_link_required:
    'You already have an account with this email. Sign in with your password, then link Google from Settings.',
  identity_linked_to_other_user: 'This Google account is already linked to a different Connect account.',
  provider_already_linked: 'A different Google account is already linked. Unlink it first.',
  last_sign_in_method: 'This is your only way to sign in, so it cannot be removed.',
  access_denied: 'Sign-in was cancelled.',
  external_login_failed: 'We could not complete sign-in with Google. Please try again.',
}

const FALLBACK = 'Something went wrong. Please try again.'

export function messageForCode(code: string | null | undefined): string | null {
  if (!code) return null
  return MESSAGES[code] ?? FALLBACK
}

export function messageForError(error: unknown): string {
  if (isApiError(error)) {
    const message = MESSAGES[error.code] ?? FALLBACK
    return error.status >= 500 && error.requestId ? `${message} (reference ${error.requestId})` : message
  }
  return FALLBACK
}
