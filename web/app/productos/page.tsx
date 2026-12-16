'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { Shell } from '../../components/shell'
import { deleteProduct, listProducts } from '../../lib/api'
import { readSession, readToken } from '../../lib/session'
import { Product } from '../../lib/types'

function ProductList() {
  const params = useSearchParams()
  const [sessionRole, setSessionRole] = useState('')
  const isAdmin = sessionRole === 'admin'
  const [products, setProducts] = useState<Product[]>([])
  const [error, setError] = useState('')

  async function load() {
    try {
      setProducts(await listProducts(readToken()))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo cargar el catálogo')
    }
  }

  useEffect(() => {
    if (!readToken()) return
    setSessionRole(readSession()?.role ?? '')
    void load()
  }, [])

  async function onDelete(product: Product) {
    const confirmed = window.confirm(`¿Eliminar ${product.upcDescription || product.upcCode}?`)
    if (!confirmed) return
    try {
      await deleteProduct(readToken(), product.id)
      await load()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo eliminar el producto')
    }
  }

  return (
    <Shell>
      <div className="toolbar">
        <div>
          <h1>Productos</h1>
          <p>{products.length} registros</p>
        </div>
        {isAdmin ? <Link className="button" href="/productos/nuevo">Nuevo producto</Link> : null}
      </div>
      {params.get('ok') ? <p className="banner">El producto quedó guardado.</p> : null}
      {error ? <p className="banner error">{error}</p> : null}
      <div className="panel table-wrap">
        <table>
          <thead>
            <tr>
              <th>UpcDescription</th>
              <th>UpcCode</th>
              <th>Categoría</th>
              <th>SubCategoría</th>
              <th>Fecha de alta</th>
              <th>Fecha de modificación</th>
              {isAdmin ? <th></th> : null}
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr key={product.id}>
                <td><Link href={`/productos/${product.id}`}>{product.upcDescription || '(sin descripción)'}</Link></td>
                <td>{product.upcCode}</td>
                <td>{product.categoryName}</td>
                <td>{product.subCategoryName}</td>
                <td>{product.dateAdded}</td>
                <td>{product.updatedDate}</td>
                {isAdmin ? (
                  <td className="actions">
                    <Link className="button secondary" href={`/productos/${product.id}/editar`}>Editar</Link>
                    <button className="danger" type="button" onClick={() => onDelete(product)}>Eliminar</button>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  )
}

export default function ProductsPage() {
  return (
    <Suspense>
      <ProductList />
    </Suspense>
  )
}
