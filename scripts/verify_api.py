#!/usr/bin/env python3
"""Comprueba las historias obligatorias contra la API en marcha."""

import json
import urllib.error
import urllib.parse
import urllib.request

API = "http://127.0.0.1:3000"
SECRET = "cambia-este-secreto"


class Http:
    def __init__(self, status, body):
        self.status = status
        self.body = body


def call(method, path, body=None, token=None, secret=SECRET, token_in_body=False):
    headers = {"X-Jwt-Secret": secret}
    data = None
    if token_in_body or method != "GET":
        payload = dict(body or {})
        if token is not None:
            payload["token"] = token
        data = json.dumps(payload).encode()
        headers["Content-Type"] = "application/json"
    elif token:
        headers["Authorization"] = f"Bearer {token}"
    request = urllib.request.Request(API + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request) as response:
            raw = response.read().decode()
            return Http(response.status, json.loads(raw) if raw else None)
    except urllib.error.HTTPError as error:
        raw = error.read().decode()
        try:
            parsed = json.loads(raw) if raw else None
        except json.JSONDecodeError:
            parsed = raw
        return Http(error.code, parsed)


def login(username, password):
    query = urllib.parse.urlencode({"username": username, "password": password})
    return call("GET", f"/auth/login?{query}")


def expect(condition, label):
    print(("ok  " if condition else "FAIL") + " " + label)
    if not condition:
        raise SystemExit(1)


def main():
    health = call("GET", "/health")
    expect(health.status == 200 and health.body.get("database") == "up", "health de API y base")

    first = call("POST", "/load", token_in_body=False)
    second = call("POST", "/load", token_in_body=False)
    expect(first.status == 201 or first.status == 200, "carga inicial")
    expect(first.body["rowsRead"] == 120, "lee las 120 filas del CSV")
    expect(first.body["products"] == second.body["products"], "la segunda carga no duplica productos")
    expect(second.body["created"] == 0, "la segunda carga no crea productos nuevos")
    expect("admin@prueba.local" in first.body["users"], "crea el usuario admin")

    missing_user = login("nadie@prueba.local", "Admin123!")
    bad_password = login("admin@prueba.local", "incorrecta")
    admin = login("admin@prueba.local", "Admin123!")
    manager = login("manager@prueba.local", "Manager123!")
    expect(missing_user.status == 401 and missing_user.body["message"] == "El usuario no existe", "usuario inexistente")
    expect(bad_password.status == 401 and bad_password.body["message"] == "La contraseña es incorrecta", "contraseña incorrecta")
    expect(admin.status == 200 and admin.body.get("accessToken"), "login admin")
    expect(manager.status == 200 and "exp" not in json.loads(__import__("base64").urlsafe_b64decode(manager.body["accessToken"].split(".")[1] + "==")), "el token no expira")

    admin_token = admin.body["accessToken"]
    manager_token = manager.body["accessToken"]
    existing = call("GET", "/products", token=admin_token)
    for product in existing.body:
        if product["upcCode"] in {"123456789012", "888888888888"}:
            call("GET", f"/products/{product['id']}/delete", token=admin_token, token_in_body=True)
    no_token = call("GET", "/products")
    expect(no_token.status == 401, "sin token responde 401")

    products = call("GET", "/products", token=admin_token)
    expect(products.status == 200 and len(products.body) == 119, "listado admin con las filas distintas del CSV")
    missing = call("GET", "/products/999999", token=admin_token)
    expect(missing.status == 404, "producto inexistente")

    categories = call("GET", "/categories", token=manager_token)
    expect(categories.status == 200 and len(categories.body) > 0, "manager consulta categorías")
    category = next(item for item in categories.body if item["code"] == "BEB")
    subs = call("GET", "/categories/BEB/subcategories", token=manager_token)
    expect(subs.status == 200 and any(item["code"] == "BEB-ENE" for item in subs.body), "subcategorías de BEB")
    expect(any(item["code"] == "BEB-ENE" for item in category["subcategories"]), "la categoría incluye sus subcategorías")

    forbidden = call("POST", "/products", token=manager_token, body={
        "upcCode": "888888888888",
        "categoryCode": "BEB",
        "subCategoryCode": "BEB-ENE",
        "upcDescription": "No debe guardarse",
    })
    expect(forbidden.status == 403, "manager no puede crear")

    invalid = call("POST", "/products", token=admin_token, body={"upcDescription": "Incompleto"})
    expect(invalid.status == 400 and "upcCode" in invalid.body["fields"], "valida campos obligatorios")

    mismatch = call("POST", "/products", token=admin_token, body={
        "upcCode": "888888888888",
        "categoryCode": "BEB",
        "subCategoryCode": "PAN-MOL",
        "upcDescription": "Clasificación cruzada",
    })
    expect(mismatch.status == 400, "rechaza subcategoría de otra categoría")

    created = call("POST", "/products", token=admin_token, body={
        "upcCode": "888888888888",
        "categoryCode": "BEB",
        "subCategoryCode": "BEB-ENE",
        "upcDescription": "Producto de verificación",
        "dateAdded": "2026-12-16T15:00:00Z",
        "updatedDate": "2026-12-16T15:00:00Z",
        "addedBy": "admin@prueba.local",
        "modifiedBy": "admin@prueba.local",
    })
    expect(created.status in (200, 201), "admin crea un producto")
    duplicate = call("POST", "/products", token=admin_token, body={
        "upcCode": "888888888888",
        "categoryCode": "BEB",
        "subCategoryCode": "BEB-ENE",
        "upcDescription": "Duplicado",
    })
    expect(duplicate.status == 409, "rechaza UpcCode duplicado")

    product_id = created.body["id"]
    deleted = call("GET", f"/products/{product_id}/delete", token=admin_token, token_in_body=True)
    expect(deleted.status == 200 and deleted.body["deleted"] is True, "elimina con GET /products/:id/delete")
    gone = call("GET", f"/products/{product_id}", token=admin_token)
    expect(gone.status == 404, "el producto eliminado ya no existe")
    print("verificación completa")


if __name__ == "__main__":
    main()
