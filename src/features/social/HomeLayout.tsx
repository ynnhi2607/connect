import { Outlet } from 'react-router'
import { DmSidebar } from './components/DmSidebar'
import './social.css'

/** /app home: conversations on the left, friends or the open conversation next to them. */
export function Component() {
  return (
    <>
      <DmSidebar />
      <Outlet />
    </>
  )
}
