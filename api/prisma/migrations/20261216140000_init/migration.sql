CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

CREATE TABLE "categories" (
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    CONSTRAINT "categories_pkey" PRIMARY KEY ("code")
);

CREATE TABLE "subcategories" (
    "category_code" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    CONSTRAINT "subcategories_pkey" PRIMARY KEY ("category_code", "code")
);

CREATE TABLE "products" (
    "id" SERIAL NOT NULL,
    "source_id" TEXT,
    "source_key" TEXT NOT NULL,
    "upc_description" TEXT NOT NULL,
    "upc_code" TEXT NOT NULL,
    "category_code" TEXT NOT NULL,
    "sub_category_code" TEXT NOT NULL,
    "date_added" TEXT NOT NULL,
    "updated_date" TEXT NOT NULL,
    "added_by" TEXT NOT NULL,
    "modified_by" TEXT NOT NULL,
    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "products_source_key_key" ON "products"("source_key");
CREATE INDEX "products_upc_code_idx" ON "products"("upc_code");

ALTER TABLE "subcategories"
ADD CONSTRAINT "subcategories_category_code_fkey"
FOREIGN KEY ("category_code") REFERENCES "categories"("code") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "products"
ADD CONSTRAINT "products_category_code_sub_category_code_fkey"
FOREIGN KEY ("category_code", "sub_category_code") REFERENCES "subcategories"("category_code", "code") ON DELETE RESTRICT ON UPDATE CASCADE;
