/// <reference types="vitest/config" />
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type ProxyOptions } from 'vite'

/**
 * The backend is reached through this dev server, exactly like through Nginx in production, so
 * cookies stay same-origin. The Host header is preserved and X-Forwarded-* added, letting Spring
 * build OAuth redirect URIs that point back at http://localhost:5173.
 */
const backend: ProxyOptions = { target: 'http://localhost:8080', changeOrigin: false, xfwd: true }

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api': backend,
      '/oauth2': backend,
      '/login/oauth2': backend,
      '/ws': { ...backend, ws: true },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    restoreMocks: true,
    // The first test in a file pays for transforming the lazy route modules.
    testTimeout: 15_000,
  },
})
