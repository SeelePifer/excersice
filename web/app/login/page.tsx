'use client'

import { FormEvent, useState } from 'react'
import { useRouter } from 'next/navigation'
import { login } from '../../lib/api'
import { saveToken } from '../../lib/session'

export default function LoginPage() {
  const router = useRouter()
  const [username, setUsername] = useState('admin@prueba.local')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setPending(true)
    try {
      const result = await login(username.trim(), password)
      saveToken(result.accessToken)
      router.replace('/productos')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo iniciar sesión')
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="login-screen">
      <form className="card login-card" onSubmit={onSubmit}>
        <p className="eyebrow">Catálogo UPC</p>
        <h1>Iniciar sesión</h1>
        {error ? <p className="banner error">{error}</p> : null}
        <label>
          Usuario
          <input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" />
        </label>
        <label>
          Contraseña
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
          />
        </label>
        <button type="submit" disabled={pending}>{pending ? 'Ingresando…' : 'Entrar'}</button>
      </form>
    </main>
  )
}
