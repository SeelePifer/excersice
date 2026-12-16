'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { ProductForm } from '../../../components/product-form'
import { Shell } from '../../../components/shell'
import { readSession } from '../../../lib/session'

export default function NewProductPage() {
  const router = useRouter()
  useEffect(() => {
    const role = readSession()?.role
    if (role && role !== 'admin') router.replace('/productos')
  }, [router])

  return (
    <Shell>
      <h1>Nuevo producto</h1>
      <ProductForm />
    </Shell>
  )
}
