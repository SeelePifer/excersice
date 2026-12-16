# Plan

Definición de listo: con la base levantada, `POST /load` dos veces deja 119 productos (120 filas, un duplicado exacto), los dos usuarios entran, el manager recibe 403 al crear, el admin crea y borra, y el front muestra el listado, el detalle y el formulario.

## Datos

- `categories.code` es el código del CSV, aunque venga vacío o en minúsculas.
- `subcategories` se identifica por (`category_code`, `code`).
- `products.upc_code` es texto. `source_key` = `Id|UpcCode` y es única.
- `users.password` es texto plano.
- Fechas en texto.

## Orden

1. Compose, CSV y esquema con migración.
2. Carga idempotente y usuarios.
3. Login JWT firmado con el secreto del request.
4. Productos y categorías con el guard de rol.
5. Front: login, listado, detalle, alta, edición, baja y categorías dependientes.
6. `/health`, Jest, e2e y el script de verificación.
7. Colección Bruno con los mismos casos, y el login con la consulta ya codificada una sola vez.
8. README y esta carpeta.

## Comprobación hecha

- Jest: 5 pruebas de reglas.
- `npm run test:e2e`: salud, carga, segunda carga sin altas nuevas, login, 401, 403, 400, 409, alta, edición y baja, contra PostgreSQL.
- `scripts/verify_api.py` contra `http://127.0.0.1:3000`: el mismo recorrido.
- La segunda carga real devolvió `created: 0`, `products: 119`, `rowsRead: 120`.
- `npx @usebruno/cli@2.15.1 run --env Local` en `bruno/`: 21 peticiones y 21 pruebas en verde. El alta de Bruno usa el UPC `919191919191` y la última petición lo borra.
- El mismo build y las mismas pruebas de la API y del front quedan en `.github/workflows/verificar.yml` para cada push.
