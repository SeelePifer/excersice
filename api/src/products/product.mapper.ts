import { Category, Product, Subcategory } from '@prisma/client'

export type ProductRecord = Product & {
  subcategory: Subcategory & { category: Category }
}

export type ProductResponse = {
  id: number
  sourceId: string | null
  upcDescription: string
  upcCode: string
  categoryCode: string
  categoryName: string
  subCategoryCode: string
  subCategoryName: string
  dateAdded: string
  updatedDate: string
  addedBy: string
  modifiedBy: string
}

export type ProductWrite = {
  upcDescription?: string
  upcCode?: string
  categoryCode?: string
  subCategoryCode?: string
  dateAdded?: string
  updatedDate?: string
  addedBy?: string
  modifiedBy?: string
}

export function toProduct(product: ProductRecord): ProductResponse {
  return {
    id: product.id,
    sourceId: product.sourceId,
    upcDescription: product.upcDescription,
    upcCode: product.upcCode,
    categoryCode: product.categoryCode,
    categoryName: product.subcategory.category.name,
    subCategoryCode: product.subCategoryCode,
    subCategoryName: product.subcategory.name,
    dateAdded: product.dateAdded,
    updatedDate: product.updatedDate,
    addedBy: product.addedBy,
    modifiedBy: product.modifiedBy,
  }
}

export const productInclude = {
  subcategory: { include: { category: true } },
} as const
