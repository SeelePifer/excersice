# Uso de IA

Herramienta: Cursor, con el modelo Grok 4.7, en modo agente. También seguí las skills de pstack (poteto-mode y figure-it-out) para partir el trabajo en unidades verificables y no dar por buena una decisión sin correrla.

La IA escribió el esqueleto de la API, el front y esta documentación. Yo (el criterio que queda en el repo) acepté el flujo que pide la prueba y rechacé las partes del enunciado técnico que borraban datos del CSV.

## Qué acepté

- NestJS, Next.js y el `docker-compose.yml` de PostgreSQL, sin cambiar el motor.
- Login `GET /auth/login` con usuario y contraseña en la URL, JWT HS256, sin expiración, y el secreto en el header `X-Jwt-Secret` que manda el front.
- Token en `Authorization` para los GET y en el campo `token` del body para crear, editar y `GET /products/:id/delete`.
- 401 distinto si el usuario no existe o si la contraseña está mal.
- 403 cuando el manager intenta modificar.
- Contraseña legible en la base, como pide la historia para soporte.
- CORS abierto.
- El 500 incluye el mensaje técnico y el stack.
- El front revisa el listado completo antes de enviar un UPC repetido, y además la API responde 409.
- Al cambiar la categoría se vuelven a pedir sus subcategorías y se limpia la selección.
- `GET /health` y el healthcheck del servicio `api` en compose.
- Pruebas Jest de las reglas, más `scripts/verify_api.py` contra la API real.

## Qué modifiqué

- La nota técnica pide guardar `UpcCode` como número de 12 dígitos. El CSV no cumple eso. Lo guardé como texto para no perder filas ni espacios ni la letra O. La unicidad se valida al crear o al cambiar el código, no con un unique de base que rechazaría la carga.
- El `Id` del archivo no sirve como llave primaria. Hay dos productos distintos con Id 50. La carga identifica una fila por `Id|UpcCode`.
- Categoría y subcategoría usan llave compuesta. Si no, `LAC-LEC` no podría vivir en `LAC` y en `BEB` a la vez, y se perdería una fila.
- Las fechas quedan en texto. Un `timestamp` no puede guardar `2026-02-30` ni `15/03/2026 10:00`.
- La carga devuelve un resumen con anomalías, pero no descarta esas filas.
- Si editas un producto cuyo UPC ya está repetido en el archivo y no cambias el código, la edición sigue. El 409 aparece cuando el código pasa a chocar con otro.

## Qué descarté

- Hashear contraseñas, expirar el token o esconder si el usuario existe. Contradicen criterios de aceptación que el evaluador puede probar al pie de la letra. Quedan señalados en el README como decisiones inseguras fuera de esta prueba.
- Borrar en cada carga los productos creados en pantalla. La idempotencia restaura las filas del archivo y deja intacto lo que no vino del CSV.
- Un único commit con todo el código.
- CRUD de categorías y de usuarios en el front. Están fuera de alcance.

## Dónde está el rastro

- `ia/prompts/encargo.md`: el pedido con el que se trabajó.
- `ia/planes/arquitectura.md`: el modelo y el orden de construcción.
- `scripts/verify_api.py`: la comprobación que se corrió contra la API, no solo la compilación.
