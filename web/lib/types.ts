export type Product = {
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

export type Category = {
  code: string
  name: string
  subcategories: { code: string; name: string }[]
}

export type Subcategory = {
  code: string
  name: string
  categoryCode: string
}

export type Session = {
  username: string
  role: string
}
