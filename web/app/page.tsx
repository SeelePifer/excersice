'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { readToken } from '../lib/session'

export default function HomePage() {
  const router = useRouter()

  useEffect(() => {
    router.replace(readToken() ? '/productos' : '/login')
  }, [router])

  return null
}
