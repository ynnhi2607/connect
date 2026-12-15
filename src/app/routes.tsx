import { Navigate, type RouteObject } from 'react-router'
import { GuestOnly, RequireAuth } from '@/features/auth/guards'
import { FullPageStatus } from '@/shared/ui/FullPageStatus'

/**
 * Every page is a lazily loaded route module exporting `Component`, so each screen ships in its own
 * chunk (the canvas-heavy landing page is not downloaded by signed-in users, and vice versa).
 */
export const routes: RouteObject[] = [
  {
    hydrateFallbackElement: <FullPageStatus>Loading…</FullPageStatus>,
    children: [
      { path: '/', lazy: () => import('@/features/landing/LandingPage') },
      {
        element: <GuestOnly />,
        children: [{ path: '/auth', lazy: () => import('@/features/auth/AuthPage') }],
      },
      {
        element: <RequireAuth />,
        children: [
          { path: '/app', lazy: () => import('@/features/home/HomePage') },
          { path: '/settings', lazy: () => import('@/features/settings/SettingsPage') },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]
