'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Shell } from '../../../components/shell'
import { deleteProduct, getProduct } from '../../../lib/api'
import { readSession, readToken } from '../../../lib/session'
import { Product } from '../../../lib/types'

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const [isAdmin, setIsAdmin] = useState(false)
  const [product, setProduct] = useState<Product | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const token = readToken()
    if (!token) return
    setIsAdmin(readSession()?.role === 'admin')
    getProduct(token, Number(params.id))
      .then(setProduct)
      .catch((caught: unknown) => setError(caught instanceof Error ? caught.message : 'No se pudo consultar el producto'))
  }, [params.id])

  async function onDelete() {
    if (!product) return
    if (!window.confirm(`¿Eliminar ${product.upcDescription || product.upcCode}?`)) return
    try {
      await deleteProduct(readToken(), product.id)
      router.push('/productos')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo eliminar el producto')
    }
  }

  return (
    <Shell>
      <div className="toolbar">
        <h1>Detalle del producto</h1>
        <Link className="button secondary" href="/productos">Volver</Link>
      </div>
      {error ? <p className="banner error">{error}</p> : null}
      {product ? (
        <section className="panel detail">
          <p><span>UpcDescription</span>{product.upcDescription}</p>
          <p><span>UpcCode</span>{product.upcCode}</p>
          <p><span>Categoría</span>{product.categoryName} ({product.categoryCode})</p>
          <p><span>SubCategoría</span>{product.subCategoryName} ({product.subCategoryCode})</p>
          <p><span>DateAdded</span>{product.dateAdded}</p>
          <p><span>UpdatedDate</span>{product.updatedDate}</p>
          <p><span>AddedBy</span>{product.addedBy}</p>
          <p><span>ModifiedBy</span>{product.modifiedBy}</p>
          {isAdmin ? (
            <div className="actions">
              <Link className="button" href={`/productos/${product.id}/editar`}>Editar</Link>
              <button className="danger" type="button" onClick={onDelete}>Eliminar</button>
            </div>
          ) : null}
        </section>
      ) : null}
    </Shell>
  )
}
