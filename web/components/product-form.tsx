'use client'

import { FormEvent, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { listCategories, listProducts, listSubcategories, saveProduct } from '../lib/api'
import { readSession, readToken } from '../lib/session'
import { Category, Product } from '../lib/types'

const EMPTY = '__empty__'

function encodeCode(code: string): string {
  return code === '' ? EMPTY : code
}

function decodeCode(value: string): string {
  return value === EMPTY ? '' : value
}

type ProductFormProps = {
  product?: Product
}

function stamp(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
}

export function ProductForm({ product }: ProductFormProps) {
  const router = useRouter()
  const [upcDescription, setUpcDescription] = useState(product?.upcDescription ?? '')
  const [upcCode, setUpcCode] = useState(product?.upcCode ?? '')
  const [categoryCode, setCategoryCode] = useState(product ? encodeCode(product.categoryCode) : '')
  const [subCategoryCode, setSubCategoryCode] = useState(product ? encodeCode(product.subCategoryCode) : '')
  const [subcategories, setSubcategories] = useState<{ code: string; name: string }[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [dateAdded, setDateAdded] = useState(product?.dateAdded ?? '')
  const [updatedDate, setUpdatedDate] = useState(product?.updatedDate ?? '')
  const [addedBy, setAddedBy] = useState(product?.addedBy ?? '')
  const [modifiedBy, setModifiedBy] = useState(product?.modifiedBy ?? '')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  useEffect(() => {
    const current = readSession()
    const now = stamp()
    if (!product) {
      setDateAdded(now)
      setUpdatedDate(now)
      if (current) {
        setAddedBy(current.username)
        setModifiedBy(current.username)
      }
      return
    }
    setUpdatedDate(now)
    if (current) setModifiedBy(current.username)
  }, [product])

  useEffect(() => {
    const token = readToken()
    if (!token) return
    listCategories(token)
      .then(setCategories)
      .catch((caught: unknown) => setError(caught instanceof Error ? caught.message : 'No se pudieron cargar las categorías'))
  }, [])

  useEffect(() => {
    const token = readToken()
    if (!token || !categoryCode) {
      setSubcategories([])
      return
    }
    const actualCategory = decodeCode(categoryCode)
    if (actualCategory === '') {
      const match = categories.find((category) => category.code === '')
      setSubcategories(match?.subcategories ?? [])
      return
    }
    let cancelled = false
    listSubcategories(token, actualCategory)
      .then((rows) => {
        if (!cancelled) setSubcategories(rows)
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(caught instanceof Error ? caught.message : 'No se pudieron cargar las subcategorías')
      })
    return () => {
      cancelled = true
    }
  }, [categoryCode, categories])

  function onCategoryChange(next: string) {
    setCategoryCode(next)
    setSubCategoryCode('')
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    const actualCategory = decodeCode(categoryCode)
    const actualSubcategory = decodeCode(subCategoryCode)
    const missing = [
      !upcCode ? 'upcCode' : '',
      !categoryCode ? 'categoryCode' : '',
      !subCategoryCode ? 'subCategoryCode' : '',
    ].filter(Boolean)
    if (missing.length > 0) {
      setError(`Faltan campos obligatorios: ${missing.join(', ')}`)
      return
    }

    const token = readToken()
    const products = await listProducts(token)
    const duplicate = products.some((item) => item.upcCode === upcCode && item.id !== product?.id)
    const unchanged = product?.upcCode === upcCode
    if (duplicate && !unchanged) {
      setError('El código UPC ya existe')
      return
    }

    setPending(true)
    try {
      await saveProduct(token, {
        upcDescription,
        upcCode,
        categoryCode: actualCategory,
        subCategoryCode: actualSubcategory,
        dateAdded,
        updatedDate,
        addedBy,
        modifiedBy,
      }, product?.id)
      router.push('/productos?ok=1')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo guardar el producto')
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="panel" onSubmit={onSubmit}>
      {error ? <p className="banner error">{error}</p> : null}
      <div className="form-grid">
        <label className="full">
          UpcDescription
          <input value={upcDescription} onChange={(event) => setUpcDescription(event.target.value)} />
        </label>
        <label>
          UpcCode
          <input value={upcCode} onChange={(event) => setUpcCode(event.target.value)} />
        </label>
        <label>
          Categoría
          <select value={categoryCode} onChange={(event) => onCategoryChange(event.target.value)}>
            <option value="">Selecciona una categoría</option>
            {categories.map((category) => (
              <option key={encodeCode(category.code)} value={encodeCode(category.code)}>
                {category.name || '(sin categoría)'}
              </option>
            ))}
          </select>
        </label>
        <label>
          SubCategoría
          <select value={subCategoryCode} onChange={(event) => setSubCategoryCode(event.target.value)}>
            <option value="">Selecciona una subcategoría</option>
            {subcategories.map((subcategory) => (
              <option key={encodeCode(subcategory.code)} value={encodeCode(subcategory.code)}>
                {subcategory.name || '(sin subcategoría)'}
              </option>
            ))}
          </select>
        </label>
        <label>
          DateAdded
          <input value={dateAdded} onChange={(event) => setDateAdded(event.target.value)} />
        </label>
        <label>
          UpdatedDate
          <input value={updatedDate} onChange={(event) => setUpdatedDate(event.target.value)} />
        </label>
        <label>
          AddedBy
          <input value={addedBy} onChange={(event) => setAddedBy(event.target.value)} />
        </label>
        <label>
          ModifiedBy
          <input value={modifiedBy} onChange={(event) => setModifiedBy(event.target.value)} />
        </label>
        <div className="form-actions full">
          <button type="submit" disabled={pending}>{pending ? 'Guardando…' : 'Guardar'}</button>
          <button className="secondary" type="button" onClick={() => router.push('/productos')}>Cancelar</button>
        </div>
      </div>
    </form>
  )
}
