/** Same rule as the server (MentionNotifier): @ followed by 2-32 of a-z 0-9 _ . not preceded by a word. */
export const MENTION = /(^|[^\w@.])@([A-Za-z0-9_.]{2,32})/g

/** Lower-cased usernames mentioned in a message; trailing dots are punctuation ("hi @bob."). */
export function mentions(body: string): string[] {
  return [...body.matchAll(MENTION)].map((match) => match[2].toLowerCase().replace(/\.+$/, ''))
}
