import { parse } from 'csv-parse/sync'
import fs from 'fs'
import path from 'path'
import { isRealUtcIso } from '../catalog/rules'

export type CatalogRow = {
  line: number
  sourceId: string
  sourceKey: string
  upcDescription: string
  upcCode: string
  categoryCode: string
  subCategoryCode: string
  dateAdded: string
  updatedDate: string
  addedBy: string
  modifiedBy: string
  anomalies: string[]
}

export function resolveCsvPath(): string {
  if (process.env.CSV_PATH) return process.env.CSV_PATH
  const candidates = [
    path.resolve(process.cwd(), 'data/productos.csv'),
    path.resolve(process.cwd(), '../data/productos.csv'),
  ]
  return candidates.find((candidate) => fs.existsSync(candidate)) ?? candidates[1]
}

export function readCatalogCsv(filePath: string): CatalogRow[] {
  const content = fs.readFileSync(filePath)
  const records = parse(content, {
    columns: true,
    skip_empty_lines: true,
    bom: true,
    relax_column_count: true,
  }) as Record<string, string>[]

  return records.map((record, index) => toCatalogRow(record, index + 2))
}

function toCatalogRow(record: Record<string, string>, line: number): CatalogRow {
  const sourceId = text(record.Id)
  const upcCode = text(record.UpcCode)
  const categoryCode = text(record.CategoryCode)
  const subCategoryCode = text(record.SubCategoryCode)
  const dateAdded = text(record.DateAdded)
  const updatedDate = text(record.UpdatedDate)
  const anomalies: string[] = []

  if (!/^\d{12}$/.test(upcCode)) anomalies.push('UpcCode no es un número de 12 dígitos')
  if (!categoryCode) anomalies.push('CategoryCode viene vacío')
  if (!subCategoryCode) anomalies.push('SubCategoryCode viene vacío')
  if (!isRealUtcIso(dateAdded)) anomalies.push('DateAdded no es una fecha UTC válida')
  if (!isRealUtcIso(updatedDate)) anomalies.push('UpdatedDate no es una fecha UTC válida')

  return {
    line,
    sourceId,
    sourceKey: `${sourceId}|${upcCode}`,
    upcDescription: text(record.UpcDescription),
    upcCode,
    categoryCode,
    subCategoryCode,
    dateAdded,
    updatedDate,
    addedBy: text(record.AddedBy),
    modifiedBy: text(record.ModifiedBy),
    anomalies,
  }
}

function text(value: string | undefined): string {
  return value ?? ''
}
