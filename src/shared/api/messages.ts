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
  server_not_found: 'This server does not exist or you are not a member.',
  channel_not_found: 'This channel does not exist or you cannot see it.',
  member_not_found: 'That person is no longer a member.',
  insufficient_role: 'Your role in this server does not allow that.',
  invalid_channel_name: 'Channel names may only contain letters, numbers, dashes and underscores.',
  channel_name_taken: 'A channel with this name already exists.',
  last_channel: 'A server must keep at least one text channel.',
  owner_cannot_leave: 'Owners cannot leave their server. Delete it instead.',
  cannot_change_owner_role: "The owner's role cannot be changed.",
  cannot_remove_self: 'Use “Leave server” instead.',
  invite_invalid: 'This invite is invalid or has expired.',
  invite_not_found: 'That invite no longer exists.',
  invalid_username: 'Usernames are 2–32 characters: lowercase letters, numbers, underscores and dots.',
  username_taken: 'That username is already taken.',
  user_not_found: 'Nobody has that username. Check the spelling.',
  cannot_target_self: "That's you!",
  user_blocked: 'You blocked this person. Unblock them first.',
  friend_request_not_allowed: 'That friend request could not be sent.',
  dm_not_allowed: 'You can message friends and people who share a server with you.',
  dm_blocked: 'You cannot send messages in this conversation.',
  not_friends: 'You can only add friends to a group.',
  group_size: 'A group has 3 to 10 people including you.',
  group_full: 'This group is full (10 people).',
  not_a_group: 'Only groups can do that.',
  not_group_owner: 'Only the group owner can remove people.',
  not_a_text_channel: 'Messages can only be sent to text channels.',
  not_a_voice_channel: 'That is not a voice channel.',
  voice_unavailable: 'Voice channels are not available right now.',
  invalid_channel_kind: 'Pick text or voice.',
  rate_limited: "You're doing that too fast.",
  service_unavailable: 'Connect is having trouble right now. Please try again in a moment.',
}

const FALLBACK = 'Something went wrong. Please try again.'

export function messageForCode(code: string | null | undefined): string | null {
  if (!code) return null
  return MESSAGES[code] ?? FALLBACK
}

export function messageForError(error: unknown): string {
  if (isApiError(error)) {
    const message = MESSAGES[error.code] ?? FALLBACK
    if (error.code === 'rate_limited' && error.retryAfterSeconds) {
      return `${message} Try again in ${error.retryAfterSeconds} s.`
    }
    return error.status >= 500 && error.requestId ? `${message} (reference ${error.requestId})` : message
  }
  return FALLBACK
}
