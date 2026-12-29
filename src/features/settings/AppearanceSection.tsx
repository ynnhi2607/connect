import { Monitor, Moon, Sun } from 'lucide-react'
import { type ThemePreference, useThemePreference } from '@/shared/theme'

const OPTIONS: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'system', label: 'System', icon: Monitor },
]

export function AppearanceSection() {
  const [preference, setPreference] = useThemePreference()

  return (
    <section className="settings-card" aria-labelledby="settings-appearance">
      <div className="settings-card-head">
        <h2 id="settings-appearance">Appearance</h2>
        <p>Choose a theme for the app. System follows your device.</p>
      </div>
      <div className="theme-options" role="radiogroup" aria-labelledby="settings-appearance">
        {OPTIONS.map(({ value, label, icon: Icon }) => (
          <button key={value} type="button" role="radio" aria-checked={preference === value}
            className={`theme-option theme-option-${value}`} onClick={() => setPreference(value)}>
            <span className="theme-swatch" aria-hidden="true"><Icon /></span>
            {label}
          </button>
        ))}
      </div>
    </section>
  )
}
