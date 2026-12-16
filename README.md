# Catálogo de productos UPC

API NestJS y front Next.js para cargar, consultar y administrar el catálogo que hoy vive en `data/productos.csv`. PostgreSQL se levanta con el `docker-compose.yml` del paquete.

## Requisitos

- Node.js 22 LTS (también corre en Node 20)
- Docker Compose, o Podman con los mismos puertos
- Puertos libres: 5432, 3000 y 3001

## Levantar el proyecto

El archivo `.env` ya está en el repositorio. No hace falta copiar `.env.example` para probar.

```bash
docker compose up -d db
cd api
npm install
npx prisma migrate deploy
npm run build
npm run load
npm start
```

En otra terminal:

```bash
cd web
npm install
npm run dev
```

- Front: http://localhost:3001
- API: http://localhost:3000
- Salud: http://localhost:3000/health

Para levantar API y front en contenedores, junto con la base:

```bash
docker compose up -d --build
```

El contenedor de la API aplica las migraciones, ejecuta la carga y publica `GET /health`, que el compose usa como healthcheck.

Adminer, opcional:

```bash
docker compose --profile tools up -d
```

http://localhost:8080, servidor `db`, usuario `prueba`, contraseña `prueba123`, base `productos_upc`.

## Carga inicial

```bash
cd api
npm run build
npm run load
```

También se puede repetir con `POST /load`. No pide token. La segunda ejecución no duplica filas: cada fila del CSV se reconcilia por `Id + UpcCode`. Un duplicado exacto del archivo queda en un solo producto. Los productos creados desde la pantalla no se borran.

El resumen indica filas leídas, categorías, subcategorías, productos y anomalías del archivo.

## Credenciales

| Usuario | Contraseña | Rol |
|---|---|---|
| admin@prueba.local | Admin123! | Consulta, alta, edición y baja |
| manager@prueba.local | Manager123! | Solo consulta |

Ejemplo de login:

```bash
curl -s -H "X-Jwt-Secret: cambia-este-secreto" \
  "http://localhost:3000/auth/login?username=admin@prueba.local&password=Admin123%21"
```

El front envía `cambia-este-secreto` en `X-Jwt-Secret` (`NEXT_PUBLIC_JWT_SECRET`). El token queda en `localStorage` con la clave `accessToken`.

En las consultas el token va en `Authorization: Bearer`. En crear, editar y eliminar va en el cuerpo, campo `token`. Eliminar es `GET /products/:id/delete`.

## Arquitectura

El pedido entra por el navegador y termina en una fila de PostgreSQL. Cada paso tiene un solo trabajo.

1. El navegador abre Next.js en el puerto 3001. La pantalla de login guarda el JWT en `localStorage`. El resto de pantallas lo leen de ahí.
2. El front manda `X-Jwt-Secret` en cada petición. En las consultas agrega `Authorization: Bearer`. En crear, editar y eliminar manda el mismo token en el campo `token` del cuerpo.
3. NestJS escucha en el puerto 3000. Un filtro convierte los errores en JSON. CORS acepta cualquier origen.
4. El guard deja pasar `/health`, `POST /load` y `GET /auth/login`. En el resto exige el secreto del header y un JWT firmado con ese secreto. Si la ruta modifica datos y el rol no es `admin`, responde 403.
5. Login compara la contraseña en texto con `users` y firma `{ sub, role }` con HS256, sin `exp`.
6. Productos y categorías no deciden permisos. Validan campos, que la subcategoría pertenezca a la categoría y que el UPC no choque con otro producto. Prisma traduce eso a SQL.
7. PostgreSQL guarda cuatro tablas: `users`, `categories`, `subcategories` y `products`. La subcategoría se identifica por categoría más código. El producto apunta a ese par. `source_key` (`Id|UpcCode`) hace que repetir la carga no duplique filas.
8. `POST /load` lee `data/productos.csv`, crea categorías y subcategorías, reconcilia productos y deja listos los dos usuarios. El contenedor de la API hace lo mismo al arrancar, después de aplicar las migraciones.
9. Compose levanta la base, espera a que esté sana, arranca la API y solo entonces el front. `GET /health` es el healthcheck de la API.

```text
Navegador
  -> Next.js :3001
    -> NestJS :3000
      -> AuthGuard
      -> Products / Categories / Load
      -> Prisma
        -> PostgreSQL :5432
```

## Pruebas

```bash
cd api && npm test
cd api && npm run test:e2e
python3 scripts/verify_api.py
```

`npm test` cubre las reglas puras: campos obligatorios, subcategoría de la categoría, UPC repetido, mensajes de login y el permiso del manager. `npm run test:e2e` levanta Nest contra PostgreSQL y recorre salud, carga, login, roles, alta, edición y baja. El script de Python hace el mismo recorrido contra la API que ya está en el puerto 3000.

## Integración continua

En cada push y en cada pull request, GitHub Actions corre `.github/workflows/verificar.yml` con Node 22:

- **API:** `npm test`, migraciones sobre PostgreSQL 16, `npm run test:e2e` y `npm run build`.
- **Front:** `npm run build`.
- **Imágenes:** `docker build` de `api/` y de `web/`.

La base del job de integración es un Postgres vacío. El CSV se lee desde `data/productos.csv`.

`.github/workflows/seguridad.yml` corre en cada push, en cada pull request y cada lunes. OWASP ZAP revisa la API y el front ya levantados. El verificador de código corre Semgrep con las reglas OWASP Top 10 y `npm audit` sobre los lockfiles. Si aparece un hallazgo de riesgo bajo o superior, el workflow abre o actualiza un issue con la etiqueta `seguridad`. Si el análisis siguiente queda limpio, cierra ese issue. El chequeo queda en rojo mientras existan hallazgos, incluidos los que la prueba pide a propósito (contraseña legible, secreto en el cliente, token sin expiración).

## Colección Bruno

La carpeta `bruno/` es la colección **Catálogo UPC**. Cubre salud, carga, login (admin, manager, usuario inexistente y contraseña incorrecta), categorías y el CRUD de productos, incluidos el 403 del manager y el 409 por UPC repetido.

En la app de Bruno: Open Collection → `bruno/`, entorno **Local**. El login deja `token` y `managerToken` para el resto de peticiones.

Por línea de comandos, con la API ya en el puerto 3000:

```bash
cd bruno
npx @usebruno/cli@2.15.1 run --env Local
```

`bruno/curls.sh` hace el mismo recorrido con curl. El correo va en la URL codificado una sola vez (`admin%40prueba.local`). Bruno no debe volver a codificar esa URL: cada login tiene `encodeUrl: false` y el header `X-Jwt-Secret` en la propia petición.

## Supuestos y decisiones

- El CSV es la fuente oficial y se cargan sus 120 filas. Hay un duplicado exacto, así que el catálogo queda en 119 productos.
- `UpcCode` se guarda como texto. El archivo trae códigos de otra longitud, notación científica, una letra O, espacios y el texto `Pack 2`. Guardarlo como número perdería esas filas y los ceros a la izquierda.
- El `Id` del archivo no es único: el 50 identifica dos productos distintos. La llave interna es propia. La carga usa `Id|UpcCode` para no duplicar al repetirse.
- Una subcategoría se identifica junto con su categoría. En el archivo, el mismo código de subcategoría aparece en dos categorías.
- Las fechas se guardan tal como vienen, en texto. Hay un 30 de febrero, una fecha `dd/mm/yyyy` y una celda corrida. La API las devuelve igual.
- No hay nombres de categoría en el CSV. El nombre visible es el código.
- La contraseña queda legible en `users.password` porque soporte debe poder consultarla. El token JWT no lleva `exp` y se firma con el secreto que manda el front en cada request. Esas reglas salen de la historia de autenticación. En un sistema real las contraseñas irían hasheadas, el secreto viviría solo en el servidor y el token caducaría.
- Un error no controlado responde 500 con `message` y `detail` (el stack) para que soporte lo vea.
- Volver a cargar restaura los campos de las filas que salieron del CSV. No borra lo que se creó en la pantalla.
