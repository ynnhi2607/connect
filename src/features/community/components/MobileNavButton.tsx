import { Menu } from 'lucide-react'
import { useMobileNav } from '../mobileNav'

/** Opens the server and channel drawer; only visible on narrow screens (see community.css). */
export function MobileNavButton() {
  const { open, setOpen } = useMobileNav()
  return (
    <button type="button" className="icon-button mobile-nav-button" aria-label="Open navigation"
      aria-expanded={open} onClick={() => setOpen(true)}>
      <Menu size={20} aria-hidden="true" />
    </button>
  )
}
