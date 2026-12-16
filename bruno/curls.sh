#!/usr/bin/env bash
# Misma colección que la carpeta bruno/. En Bruno: Open Collection -> bruno/
# y elige el entorno Local. Ejecuta primero login-admin y login-manager.
set -euo pipefail

BASE="${BASE:-http://localhost:3000}"
SECRET="${SECRET:-cambia-este-secreto}"

echo "# salud"
curl -sS "$BASE/health"
echo

echo "# carga"
curl -sS -X POST -H "X-Jwt-Secret: $SECRET" "$BASE/load"
echo

echo "# login admin"
ADMIN=$(curl -sS -H "X-Jwt-Secret: $SECRET" \
  "$BASE/auth/login?username=admin@prueba.local&password=Admin123%21")
echo "$ADMIN"
TOKEN=$(printf '%s' "$ADMIN" | python3 -c 'import sys,json; print(json.load(sys.stdin)["accessToken"])')

echo "# login manager"
MANAGER=$(curl -sS -H "X-Jwt-Secret: $SECRET" \
  "$BASE/auth/login?username=manager@prueba.local&password=Manager123%21")
echo "$MANAGER"
MANAGER_TOKEN=$(printf '%s' "$MANAGER" | python3 -c 'import sys,json; print(json.load(sys.stdin)["accessToken"])')

echo "# usuario inexistente"
curl -sS -H "X-Jwt-Secret: $SECRET" \
  "$BASE/auth/login?username=nadie@prueba.local&password=Admin123%21"
echo

echo "# contraseña incorrecta"
curl -sS -H "X-Jwt-Secret: $SECRET" \
  "$BASE/auth/login?username=admin@prueba.local&password=incorrecta"
echo

echo "# categorías"
curl -sS -H "X-Jwt-Secret: $SECRET" -H "Authorization: Bearer $TOKEN" \
  "$BASE/categories"
echo

echo "# subcategorías de BEB"
curl -sS -H "X-Jwt-Secret: $SECRET" -H "Authorization: Bearer $TOKEN" \
  "$BASE/categories/BEB/subcategories"
echo

echo "# listar productos"
curl -sS -H "X-Jwt-Secret: $SECRET" -H "Authorization: Bearer $TOKEN" \
  "$BASE/products"
echo

echo "# detalle"
curl -sS -H "X-Jwt-Secret: $SECRET" -H "Authorization: Bearer $TOKEN" \
  "$BASE/products/1"
echo

echo "# listar sin token"
curl -sS -H "X-Jwt-Secret: $SECRET" "$BASE/products"
echo

echo "# detalle inexistente"
curl -sS -H "X-Jwt-Secret: $SECRET" -H "Authorization: Bearer $TOKEN" \
  "$BASE/products/999999"
echo

echo "# crear sin campos"
curl -sS -X POST -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "{\"upcDescription\":\"Incompleto\",\"token\":\"$TOKEN\"}" \
  "$BASE/products"
echo

echo "# subcategoría ajena"
curl -sS -X POST -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "{\"upcCode\":\"929292929292\",\"categoryCode\":\"BEB\",\"subCategoryCode\":\"PAN-MOL\",\"upcDescription\":\"Clasificación cruzada\",\"token\":\"$TOKEN\"}" \
  "$BASE/products"
echo

echo "# manager no crea"
curl -sS -X POST -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "{\"upcCode\":\"939393939393\",\"categoryCode\":\"BEB\",\"subCategoryCode\":\"BEB-ENE\",\"upcDescription\":\"No debe guardarse\",\"token\":\"$MANAGER_TOKEN\"}" \
  "$BASE/products"
echo

echo "# crear"
CREATED=$(curl -sS -X POST -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "{\"upcCode\":\"919191919191\",\"categoryCode\":\"BEB\",\"subCategoryCode\":\"BEB-ENE\",\"upcDescription\":\"Producto desde Bruno\",\"dateAdded\":\"2026-12-16T16:00:00Z\",\"updatedDate\":\"2026-12-16T16:00:00Z\",\"addedBy\":\"admin@prueba.local\",\"modifiedBy\":\"admin@prueba.local\",\"token\":\"$TOKEN\"}" \
  "$BASE/products")
echo "$CREATED"
PRODUCT_ID=$(printf '%s' "$CREATED" | python3 -c 'import sys,json; print(json.load(sys.stdin)["id"])')

echo "# duplicado"
curl -sS -X POST -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "{\"upcCode\":\"919191919191\",\"categoryCode\":\"BEB\",\"subCategoryCode\":\"BEB-ENE\",\"upcDescription\":\"Duplicado\",\"token\":\"$TOKEN\"}" \
  "$BASE/products"
echo

echo "# actualizar"
curl -sS -X PUT -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "{\"upcCode\":\"919191919191\",\"categoryCode\":\"LAC\",\"subCategoryCode\":\"LAC-LEC\",\"upcDescription\":\"Producto editado desde Bruno\",\"dateAdded\":\"2026-12-16T16:00:00Z\",\"updatedDate\":\"2026-12-16T16:05:00Z\",\"addedBy\":\"admin@prueba.local\",\"modifiedBy\":\"admin@prueba.local\",\"token\":\"$TOKEN\"}" \
  "$BASE/products/$PRODUCT_ID"
echo

echo "# actualizar con PATCH"
curl -sS -X PATCH -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "{\"upcCode\":\"919191919191\",\"categoryCode\":\"LAC\",\"subCategoryCode\":\"LAC-LEC\",\"upcDescription\":\"Producto editado con PATCH\",\"dateAdded\":\"2026-12-16T16:00:00Z\",\"updatedDate\":\"2026-12-16T16:06:00Z\",\"addedBy\":\"admin@prueba.local\",\"modifiedBy\":\"admin@prueba.local\",\"token\":\"$TOKEN\"}" \
  "$BASE/products/$PRODUCT_ID"
echo

echo "# manager no elimina"
curl -sS -X GET -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "{\"token\":\"$MANAGER_TOKEN\"}" \
  "$BASE/products/$PRODUCT_ID/delete"
echo

echo "# eliminar"
curl -sS -X GET -H "X-Jwt-Secret: $SECRET" -H "Content-Type: application/json" \
  -d "{\"token\":\"$TOKEN\"}" \
  "$BASE/products/$PRODUCT_ID/delete"
echo
