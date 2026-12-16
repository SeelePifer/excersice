'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { ProductForm } from '../../../../components/product-form'
import { Shell } from '../../../../components/shell'
import { getProduct } from '../../../../lib/api'
import { readSession, readToken } from '../../../../lib/session'
import { Product } from '../../../../lib/types'

export default function EditProductPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const [product, setProduct] = useState<Product | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const role = readSession()?.role
    if (role && role !== 'admin') router.replace('/productos')
  }, [router])

  useEffect(() => {
    const token = readToken()
    if (!token) return
    getProduct(token, Number(params.id))
      .then(setProduct)
      .catch((caught: unknown) => setError(caught instanceof Error ? caught.message : 'El producto no existe'))
  }, [params.id])

  return (
    <Shell>
      <h1>Editar producto</h1>
      {error ? <p className="banner error">{error}</p> : null}
      {product ? <ProductForm product={product} /> : null}
    </Shell>
  )
}
