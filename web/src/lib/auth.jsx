import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, getToken, setToken } from './api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [state, setState] = useState('loading')

  useEffect(() => {
    let cancelled = false

    if (!getToken()) {
      setState('anonymous')
      return () => {
        cancelled = true
      }
    }

    api
      .me()
      .then((payload) => {
        if (cancelled) return
        setUser(payload.data.user)
        setState('authenticated')
      })
      .catch(() => {
        if (cancelled) return
        setToken(null)
        setUser(null)
        setState('anonymous')
      })

    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(async (email, password) => {
    const payload = await api.login({
      email,
      password,
      client: 'dashboard',
      device_name: 'dispatch-dashboard',
    })

    setToken(payload.data.token)
    setUser(payload.data.user)
    setState('authenticated')

    return payload.data.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.logout()
    } catch {
      /* token may already be gone */
    }

    setToken(null)
    setUser(null)
    setState('anonymous')
  }, [])

  const value = useMemo(() => ({ user, state, login, logout }), [user, state, login, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (context === null) {
    throw new Error('useAuth must be used inside AuthProvider')
  }

  return context
}
