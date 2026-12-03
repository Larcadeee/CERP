import { createContext, useContext } from 'react'

const SessionContext = createContext(null)

export function SessionProvider({ value, children }) {
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession() {
  const context = useContext(SessionContext)

  if (context === null) throw new Error('useSession must be used inside SessionProvider')

  return context
}
