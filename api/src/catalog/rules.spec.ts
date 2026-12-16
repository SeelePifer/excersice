import jwt from 'jsonwebtoken'
import { readToken, signToken } from './jwt'
import { decideAccess, loginFailure, missingProductFields, subcategoryBelongs, upcTaken } from './rules'

describe('reglas de producto', () => {
  it('marca los campos obligatorios vacíos', () => {
    expect(missingProductFields({ upcCode: '', categoryCode: 'BEB', subCategoryCode: null })).toEqual([
      'upcCode',
      'subCategoryCode',
    ])
    expect(missingProductFields({ upcCode: '123456789012', categoryCode: 'BEB', subCategoryCode: 'BEB-ENE' })).toEqual(
      [],
    )
  })

  it('exige que la subcategoría pertenezca a la categoría', () => {
    const pairs = [{ categoryCode: 'BEB', code: 'BEB-ENE' }]
    expect(subcategoryBelongs('BEB', 'BEB-ENE', pairs)).toBe(true)
    expect(subcategoryBelongs('LAC', 'BEB-ENE', pairs)).toBe(false)
  })

  it('detecta un UpcCode ya usado por otro producto', () => {
    const products = [{ id: 1, upcCode: '795106933306' }]
    expect(upcTaken(products, '795106933306')).toBe(true)
    expect(upcTaken(products, '795106933306', 1)).toBe(false)
    expect(upcTaken(products, '000000000000')).toBe(false)
  })
})

describe('autenticación y permisos', () => {
  it('distingue usuario inexistente de contraseña incorrecta', () => {
    expect(loginFailure(null, 'Admin123!')).toBe('El usuario no existe')
    expect(
      loginFailure({ username: 'admin@prueba.local', password: 'Admin123!', role: 'admin' }, 'no'),
    ).toBe('La contraseña es incorrecta')
    expect(
      loginFailure({ username: 'admin@prueba.local', password: 'Admin123!', role: 'admin' }, 'Admin123!'),
    ).toBeNull()
  })

  it('firma HS256 sin fecha de expiración y el manager no puede modificar', () => {
    const token = signToken({ sub: 'manager@prueba.local', role: 'manager' }, 'cambia-este-secreto')
    const decoded = jwt.decode(token, { complete: true })
    expect(decoded && typeof decoded === 'object' && decoded.header.alg).toBe('HS256')
    expect(readToken(token, 'cambia-este-secreto').role).toBe('manager')
    const payload = jwt.decode(token)
    expect(payload && typeof payload === 'object' && 'exp' in payload).toBe(false)

    expect(
      decideAccess({
        secret: 'cambia-este-secreto',
        token,
        mutation: true,
        payload: { sub: 'manager@prueba.local', role: 'manager' },
        tokenError: false,
      }),
    ).toMatchObject({ allow: false, status: 403 })

    expect(
      decideAccess({
        secret: 'cambia-este-secreto',
        token: undefined,
        mutation: false,
        payload: null,
        tokenError: false,
      }),
    ).toMatchObject({ allow: false, status: 401 })

    expect(
      decideAccess({
        secret: 'cambia-este-secreto',
        token,
        mutation: false,
        payload: { sub: 'manager@prueba.local', role: 'manager' },
        tokenError: false,
      }),
    ).toMatchObject({ allow: true, role: 'manager' })
  })
})
