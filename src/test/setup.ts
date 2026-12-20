import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, vi } from 'vitest'
import { FakeWebSocket } from './fakeWebSocket'
import { server } from './server'

// Route modules are lazy; the first render in a test file waits for Vite to transform them.
configure({ asyncUtilTimeout: 5000 })

// jsdom has no canvas; decorative canvases simply skip drawing when there is no context.
HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext

beforeAll(() => {
  // Any request without a handler fails the test instead of silently hitting the network.
  server.listen({ onUnhandledFrame: 'error' })
  // The realtime client opens sockets; tests drive them through FakeWebSocket. Installed after MSW,
  // which patches WebSocket itself when it starts listening.
  vi.stubGlobal('WebSocket', FakeWebSocket)
})

afterEach(() => {
  cleanup()
  FakeWebSocket.reset()
  server.resetHandlers()
  for (const cookie of document.cookie.split('; ')) {
    const name = cookie.split('=')[0]
    if (name) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`
  }
})

afterAll(() => server.close())
