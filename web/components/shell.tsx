'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { clearToken, readSession, readToken } from '../lib/session'
import { Session } from '../lib/types'

export function Shell({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [session, setSession] = useState<Session | null>(null)

  useEffect(() => {
    if (!readToken()) {
      router.replace('/login')
      return
    }
    setSession(readSession())
  }, [router])

  function logout() {
    clearToken()
    router.replace('/login')
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Catálogo de productos</p>
          <strong>{session?.username}</strong>
          <p>{session?.role === 'admin' ? 'Administrador' : 'Consulta'}</p>
        </div>
        <button className="secondary" type="button" onClick={logout}>Cerrar sesión</button>
      </header>
      <div className="page">{children}</div>
    </div>
  )
}
