import { Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { CatalogRow, readCatalogCsv, resolveCsvPath } from './csv'

const USERS = [
  { username: 'admin@prueba.local', password: 'Admin123!', role: 'admin' },
  { username: 'manager@prueba.local', password: 'Manager123!', role: 'manager' },
]

type ProductData = {
  sourceId: string
  upcDescription: string
  upcCode: string
  categoryCode: string
  subCategoryCode: string
  dateAdded: string
  updatedDate: string
  addedBy: string
  modifiedBy: string
}

@Injectable()
export class LoadService {
  constructor(private readonly prisma: PrismaService) {}

  async load(filePath = resolveCsvPath()) {
    const rows = readCatalogCsv(filePath)
    const seenKeys = new Set<string>()
    let collapsedExactDuplicates = 0
    let created = 0
    let updated = 0
    let unchanged = 0

    await this.prisma.$transaction(async (tx) => {
      for (const code of unique(rows.map((row) => row.categoryCode))) {
        await tx.category.upsert({
          where: { code },
          update: {},
          create: { code, name: code || '(sin categoría)' },
        })
      }

      const subcategories = uniquePairs(rows)
      for (const pair of subcategories) {
        await tx.subcategory.upsert({
          where: { categoryCode_code: { categoryCode: pair.categoryCode, code: pair.code } },
          update: {},
          create: {
            categoryCode: pair.categoryCode,
            code: pair.code,
            name: pair.code || '(sin subcategoría)',
          },
        })
      }

      for (const row of rows) {
        if (seenKeys.has(row.sourceKey)) collapsedExactDuplicates += 1
        seenKeys.add(row.sourceKey)

        const data = productData(row)
        const existing = await tx.product.findUnique({ where: { sourceKey: row.sourceKey } })
        if (!existing) {
          await tx.product.create({ data: { sourceKey: row.sourceKey, ...data } })
          created += 1
          continue
        }
        if (sameProduct(existing, data)) {
          unchanged += 1
          continue
        }
        await tx.product.update({ where: { sourceKey: row.sourceKey }, data })
        updated += 1
      }

      for (const user of USERS) {
        await tx.user.upsert({
          where: { username: user.username },
          update: { password: user.password, role: user.role },
          create: user,
        })
      }
    }, { timeout: 20000 })

    const [categories, subcategories, products] = await Promise.all([
      this.prisma.category.count(),
      this.prisma.subcategory.count(),
      this.prisma.product.count(),
    ])

    return {
      filePath,
      rowsRead: rows.length,
      categories,
      subcategories,
      products,
      created,
      updated,
      unchanged,
      collapsedExactDuplicates,
      users: USERS.map((user) => user.username),
      anomalies: rows
        .filter((row) => row.anomalies.length > 0)
        .map((row) => ({ line: row.line, sourceKey: row.sourceKey, issues: row.anomalies })),
    }
  }
}

function productData(row: CatalogRow): ProductData {
  return {
    sourceId: row.sourceId,
    upcDescription: row.upcDescription,
    upcCode: row.upcCode,
    categoryCode: row.categoryCode,
    subCategoryCode: row.subCategoryCode,
    dateAdded: row.dateAdded,
    updatedDate: row.updatedDate,
    addedBy: row.addedBy,
    modifiedBy: row.modifiedBy,
  }
}

function sameProduct(
  existing: Omit<ProductData, 'sourceId'> & { sourceId: string | null },
  next: ProductData,
): boolean {
  return (Object.keys(next) as (keyof ProductData)[]).every((key) => existing[key] === next[key])
}

function unique(values: string[]): string[] {
  return [...new Set(values)]
}

function uniquePairs(rows: CatalogRow[]): { categoryCode: string; code: string }[] {
  const pairs = new Map<string, { categoryCode: string; code: string }>()
  for (const row of rows) {
    pairs.set(`${row.categoryCode}\u0000${row.subCategoryCode}`, {
      categoryCode: row.categoryCode,
      code: row.subCategoryCode,
    })
  }
  return [...pairs.values()]
}

export type LoadTransaction = Prisma.TransactionClient
