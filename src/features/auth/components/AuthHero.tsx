import { Hash, Mic, Users } from 'lucide-react'

const FEATURES = [
  { icon: Hash, title: 'Servers & channels', text: 'Your groups, organised by topic.' },
  { icon: Mic, title: 'Voice rooms & calls', text: 'Hop in and talk, or share your screen.' },
  { icon: Users, title: 'Friends & messages', text: 'One-to-one or small group chats.' },
]

function AuthHero() {
  return (
    <div className="auth-copy">
      <div className="headline">
        <p>A quiet place to belong</p>
        <h1>Return to <em>your people.</em></h1>
        <span>Your conversations are waiting below the surface.</span>
      </div>

      <ul className="auth-features">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <li key={title}>
            <span className="auth-feature-icon" aria-hidden="true"><Icon /></span>
            <span>
              <strong>{title}</strong>
              <small>{text}</small>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default AuthHero
