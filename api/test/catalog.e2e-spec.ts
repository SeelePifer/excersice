import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { AllExceptionsFilter } from '../src/common/http-exception.filter'
import '../src/load-env'

const SECRET = 'cambia-este-secreto'
const UPC = '919191919191'

describe('Catálogo (integración)', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()
    app = moduleRef.createNestApplication()
    app.enableCors({ origin: '*' })
    app.useGlobalFilters(new AllExceptionsFilter())
    await app.init()
  })

  afterAll(async () => {
    await app.close()
  })

  it('reporta la API y la base en /health', async () => {
    const response = await request(app.getHttpServer()).get('/health').expect(200)
    expect(response.body).toEqual({ status: 'ok', api: 'up', database: 'up' })
  })

  it('carga las 120 filas y no las duplica al repetir', async () => {
    const first = await request(app.getHttpServer()).post('/load').expect(201)
    const second = await request(app.getHttpServer()).post('/load').expect(201)

    expect(first.body.rowsRead).toBe(120)
    expect(first.body.products).toBeGreaterThanOrEqual(119)
    expect(second.body.created).toBe(0)
    expect(second.body.products).toBe(first.body.products)
    expect(second.body.users).toEqual(['admin@prueba.local', 'manager@prueba.local'])
  })

  it('distingue usuario inexistente, contraseña incorrecta y login válido', async () => {
    const missing = await request(app.getHttpServer())
      .get('/auth/login')
      .query({ username: 'nadie@prueba.local', password: 'Admin123!' })
      .set('X-Jwt-Secret', SECRET)
      .expect(401)
    const wrong = await request(app.getHttpServer())
      .get('/auth/login')
      .query({ username: 'admin@prueba.local', password: 'incorrecta' })
      .set('X-Jwt-Secret', SECRET)
      .expect(401)
    const admin = await request(app.getHttpServer())
      .get('/auth/login')
      .query({ username: 'admin@prueba.local', password: 'Admin123!' })
      .set('X-Jwt-Secret', SECRET)
      .expect(200)

    expect(missing.body.message).toBe('El usuario no existe')
    expect(wrong.body.message).toBe('La contraseña es incorrecta')
    expect(admin.body.accessToken).toEqual(expect.any(String))
    expect(JSON.parse(Buffer.from(admin.body.accessToken.split('.')[1], 'base64url').toString()).exp).toBeUndefined()
  })

  it('exige token para consultar y deja al manager solo en lectura', async () => {
    const admin = await login('admin@prueba.local', 'Admin123!')
    const manager = await login('manager@prueba.local', 'Manager123!')

    await request(app.getHttpServer()).get('/products').expect(401)

    const products = await request(app.getHttpServer())
      .get('/products')
      .set('X-Jwt-Secret', SECRET)
      .set('Authorization', `Bearer ${manager}`)
      .expect(200)
    expect(products.body.length).toBeGreaterThanOrEqual(119)
    expect(products.body[0]).toEqual(
      expect.objectContaining({
        upcDescription: expect.any(String),
        upcCode: expect.any(String),
        categoryCode: expect.any(String),
        subCategoryCode: expect.any(String),
        dateAdded: expect.any(String),
        updatedDate: expect.any(String),
      }),
    )

    const categories = await request(app.getHttpServer())
      .get('/categories')
      .set('X-Jwt-Secret', SECRET)
      .set('Authorization', `Bearer ${manager}`)
      .expect(200)
    const beverages = categories.body.find((category: { code: string }) => category.code === 'BEB')
    expect(beverages.subcategories.some((item: { code: string }) => item.code === 'BEB-ENE')).toBe(true)

    const subs = await request(app.getHttpServer())
      .get('/categories/BEB/subcategories')
      .set('X-Jwt-Secret', SECRET)
      .set('Authorization', `Bearer ${admin}`)
      .expect(200)
    expect(subs.body.map((item: { code: string }) => item.code)).toContain('BEB-ENE')

    await request(app.getHttpServer())
      .post('/products')
      .set('X-Jwt-Secret', SECRET)
      .send({ token: manager, upcCode: UPC, categoryCode: 'BEB', subCategoryCode: 'BEB-ENE' })
      .expect(403)
  })

  it('valida el alta, actualiza y elimina un producto de admin', async () => {
    const admin = await login('admin@prueba.local', 'Admin123!')
    await removeIfPresent(admin, UPC)

    await request(app.getHttpServer())
      .post('/products')
      .set('X-Jwt-Secret', SECRET)
      .send({ token: admin, upcDescription: 'Incompleto' })
      .expect(400)
      .expect((response) => {
        expect(response.body.fields).toEqual(expect.arrayContaining(['upcCode', 'categoryCode', 'subCategoryCode']))
      })

    await request(app.getHttpServer())
      .post('/products')
      .set('X-Jwt-Secret', SECRET)
      .send({
        token: admin,
        upcCode: UPC,
        categoryCode: 'BEB',
        subCategoryCode: 'PAN-MOL',
        upcDescription: 'Clasificación cruzada',
      })
      .expect(400)

    const created = await request(app.getHttpServer())
      .post('/products')
      .set('X-Jwt-Secret', SECRET)
      .send({
        token: admin,
        upcCode: UPC,
        categoryCode: 'BEB',
        subCategoryCode: 'BEB-ENE',
        upcDescription: 'Producto de integración',
        dateAdded: '2026-12-16T16:00:00Z',
        updatedDate: '2026-12-16T16:00:00Z',
        addedBy: 'admin@prueba.local',
        modifiedBy: 'admin@prueba.local',
      })
      .expect(201)

    expect(created.body).toEqual(
      expect.objectContaining({
        upcCode: UPC,
        categoryCode: 'BEB',
        subCategoryCode: 'BEB-ENE',
        dateAdded: '2026-12-16T16:00:00Z',
      }),
    )

    await request(app.getHttpServer())
      .post('/products')
      .set('X-Jwt-Secret', SECRET)
      .send({
        token: admin,
        upcCode: UPC,
        categoryCode: 'BEB',
        subCategoryCode: 'BEB-ENE',
        upcDescription: 'Duplicado',
      })
      .expect(409)

    const updated = await request(app.getHttpServer())
      .put(`/products/${created.body.id}`)
      .set('X-Jwt-Secret', SECRET)
      .send({
        token: admin,
        upcCode: UPC,
        categoryCode: 'LAC',
        subCategoryCode: 'LAC-LEC',
        upcDescription: 'Producto editado',
        dateAdded: '2026-12-16T16:00:00Z',
        updatedDate: '2026-12-16T16:05:00Z',
        addedBy: 'admin@prueba.local',
        modifiedBy: 'admin@prueba.local',
      })
      .expect(200)
    expect(updated.body.upcDescription).toBe('Producto editado')
    expect(updated.body.categoryCode).toBe('LAC')

    const detail = await request(app.getHttpServer())
      .get(`/products/${created.body.id}`)
      .set('X-Jwt-Secret', SECRET)
      .set('Authorization', `Bearer ${admin}`)
      .expect(200)
    expect(detail.body.subCategoryCode).toBe('LAC-LEC')

    await request(app.getHttpServer()).get('/products/999999').set('X-Jwt-Secret', SECRET).set('Authorization', `Bearer ${admin}`).expect(404)

    const manager = await login('manager@prueba.local', 'Manager123!')
    await request(app.getHttpServer())
      .get(`/products/${created.body.id}/delete`)
      .set('X-Jwt-Secret', SECRET)
      .send({ token: manager })
      .expect(403)

    await request(app.getHttpServer())
      .get(`/products/${created.body.id}/delete`)
      .set('X-Jwt-Secret', SECRET)
      .send({ token: admin })
      .expect(200)

    await request(app.getHttpServer())
      .get(`/products/${created.body.id}`)
      .set('X-Jwt-Secret', SECRET)
      .set('Authorization', `Bearer ${admin}`)
      .expect(404)
  })

  async function login(username: string, password: string): Promise<string> {
    const response = await request(app.getHttpServer())
      .get('/auth/login')
      .query({ username, password })
      .set('X-Jwt-Secret', SECRET)
      .expect(200)
    return response.body.accessToken as string
  }

  async function removeIfPresent(token: string, upcCode: string): Promise<void> {
    const list = await request(app.getHttpServer())
      .get('/products')
      .set('X-Jwt-Secret', SECRET)
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
    const existing = list.body.find((product: { upcCode: string }) => product.upcCode === upcCode)
    if (!existing) return
    await request(app.getHttpServer())
      .get(`/products/${existing.id}/delete`)
      .set('X-Jwt-Secret', SECRET)
      .send({ token })
      .expect(200)
  }
})
