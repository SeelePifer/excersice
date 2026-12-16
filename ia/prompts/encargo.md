# Encargo

Analizar y extraer `paquete_candidato.zip` y construir la prueba técnica del catálogo UPC con el stack obligatorio.

Condiciones que no se negocian:

- Backend Node.js con NestJS.
- Frontend React con Next.js.
- PostgreSQL con el docker-compose entregado.
- Carpeta `ia/` con herramientas, prompts, planes y el criterio de qué se aceptó, qué se cambió y qué se descartó.
- Commits incrementales con mensajes claros, solo hasta las 10:00 p. m. hora de El Salvador.
- README con arranque, carga inicial, variables y credenciales. El `.env` va en el repositorio.
- Historias obligatorias HU-01 a HU-04. HU-E1, HU-E2 y HU-E3 si el obligatorio queda cerrado.
- Las historias las redactó un Product Owner no técnico. El CSV manda cuando una nota técnica las contradice.

Prompt de trabajo, resumido: leer el PDF y el CSV, detectar dónde el archivo no cumple las notas técnicas, elegir un modelo que cargue todas las filas sin duplicar al repetir la carga, implementar auth y CRUD como están escritos (incluido lo inseguro que es criterio de aceptación) y comprobarlo contra la API y el front en marcha.

Pedido posterior: dejar en `bruno/` todas las llamadas (salud, carga, login, categorías y productos) para abrirlas en Bruno y repetirlas con curl. Cuando el login del manager respondió 401 «El usuario no existe» aunque el mismo curl desde la terminal devolvía 200, el arreglo pedido fue en la colección, no en la API.
