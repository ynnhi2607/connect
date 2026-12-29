import { createContext, useContext } from 'react'

/** Phones show one pane at a time: the server rail and channel list slide in as a drawer. */
export type MobileNav = { open: boolean; setOpen: (open: boolean) => void }

export const MobileNavContext = createContext<MobileNav>({ open: false, setOpen: () => {} })

export const useMobileNav = () => useContext(MobileNavContext)
