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
6. `/health`, Jest y el script de verificación.
7. README y esta carpeta.

## Comprobación hecha

- Jest: 5 pruebas de reglas.
- `scripts/verify_api.py` contra `http://127.0.0.1:3000`: carga, segunda carga sin altas nuevas, login, 401, 403, 400, 409, alta y `GET /products/:id/delete`.
- La segunda carga real devolvió `created: 0`, `products: 119`, `rowsRead: 120`.
