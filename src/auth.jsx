import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, getToken, setToken, setUnauthorizedHandler } from './api'
import { clearLoadCache } from './useLoad'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

// Only accounts with role "admin" can use the panel; the backend checks the role on every admin call too
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(Boolean(getToken()))

  const logout = useCallback(() => {
    setToken(null)
    clearLoadCache()
    setUser(null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(logout)
    if (!getToken()) return
    api.me().then((res) => {
      if (res.ok && res.user.role === 'admin') setUser(res.user)
      else setToken(null)
      setChecking(false)
    })
  }, [logout])

  const login = useCallback(async (id, password) => {
    const res = await api.login(id, password)
    if (!res.ok) return res
    // Customer accounts get a code step instead of a token: they cannot use the panel
    if (res.otpRequired || res.user?.role !== 'admin') return { ok: false, message: 'This account is not an admin. Please use an admin account.' }
    setToken(res.token)
    setUser(res.user)
    return res
  }, [])

  const value = useMemo(() => ({ user, checking, login, logout }), [user, checking, login, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
