import AuthPage from './pages/auth'
import AppPage from './pages/app'
import OceanPage from './pages/ocean'

function App() {
  if (window.location.pathname === '/app') return <AppPage />
  if (window.location.pathname === '/auth') return <AuthPage />
  return <OceanPage />
}

export default App
