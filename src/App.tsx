import { useState } from 'react'
import { HashRouter, Route, Routes } from 'react-router'
import HomePage from './pages/Home'
import LoginPage from './pages/Login'
import { useUserStore, type UserRole } from './store/userStore'

export default function App() {
  // Demo-only "auth" gate: no real backend, so signing in just means the
  // person has picked which role to preview the app as.
  const [isSignedIn, setIsSignedIn] = useState(false)
  const setRole = useUserStore((state) => state.setRole)

  const handleSignIn = (role: UserRole) => {
    setRole(role)
    setIsSignedIn(true)
  }

  const handleSignOut = () => {
    setIsSignedIn(false)
  }

  if (!isSignedIn) {
    return <LoginPage onSignIn={handleSignIn} />
  }

  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<HomePage onSignOut={handleSignOut} />} />
      </Routes>
    </HashRouter>
  )
}
