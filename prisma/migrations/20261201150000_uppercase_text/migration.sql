-- Text fields are stored in uppercase (business-rules.md → Text in uppercase,
-- requested by the developer on 2026-12-01). E-mails and passwords are not
-- text fields in this sense and are untouched.
-- Stage 1: convert existing rows. Stage 2: CHECK constraints so nothing can
-- store lowercase again (the app also uppercases in the Zod schemas).
-- Both target databases uppercase accented letters (verified: 'café' -> 'CAFÉ').

UPDATE "customers" SET "name" = upper("name") WHERE "name" <> upper("name");
UPDATE "products" SET "name" = upper("name"), "description" = upper("description"), "code" = upper("code") WHERE "name" <> upper("name") OR "description" <> upper("description") OR "code" <> upper("code");
UPDATE "users" SET "name" = upper("name") WHERE "name" <> upper("name");
UPDATE "companies" SET "legalName" = upper("legalName"), "tradeName" = upper("tradeName"), "street" = upper("street"), "number" = upper("number"), "complement" = upper("complement"), "district" = upper("district"), "city" = upper("city") WHERE "legalName" <> upper("legalName") OR "tradeName" <> upper("tradeName") OR "street" <> upper("street") OR "number" <> upper("number") OR "complement" <> upper("complement") OR "district" <> upper("district") OR "city" <> upper("city");
UPDATE "payment_methods" SET "name" = upper("name") WHERE "name" <> upper("name");
UPDATE "sale_items" SET "productName" = upper("productName") WHERE "productName" <> upper("productName");
UPDATE "sales" SET "customerName" = upper("customerName") WHERE "customerName" <> upper("customerName");
UPDATE "sale_payments" SET "methodName" = upper("methodName") WHERE "methodName" <> upper("methodName");

ALTER TABLE "customers" ADD CONSTRAINT "customers_name_upper" CHECK ("name" = upper("name"));
ALTER TABLE "products" ADD CONSTRAINT "products_name_upper" CHECK ("name" = upper("name"));
ALTER TABLE "products" ADD CONSTRAINT "products_description_upper" CHECK ("description" = upper("description"));
ALTER TABLE "products" ADD CONSTRAINT "products_code_upper" CHECK ("code" = upper("code"));
ALTER TABLE "users" ADD CONSTRAINT "users_name_upper" CHECK ("name" = upper("name"));
ALTER TABLE "companies" ADD CONSTRAINT "companies_legalName_upper" CHECK ("legalName" = upper("legalName"));
ALTER TABLE "companies" ADD CONSTRAINT "companies_tradeName_upper" CHECK ("tradeName" = upper("tradeName"));
ALTER TABLE "companies" ADD CONSTRAINT "companies_street_upper" CHECK ("street" = upper("street"));
ALTER TABLE "companies" ADD CONSTRAINT "companies_number_upper" CHECK ("number" = upper("number"));
ALTER TABLE "companies" ADD CONSTRAINT "companies_complement_upper" CHECK ("complement" = upper("complement"));
ALTER TABLE "companies" ADD CONSTRAINT "companies_district_upper" CHECK ("district" = upper("district"));
ALTER TABLE "companies" ADD CONSTRAINT "companies_city_upper" CHECK ("city" = upper("city"));
ALTER TABLE "payment_methods" ADD CONSTRAINT "payment_methods_name_upper" CHECK ("name" = upper("name"));
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_productName_upper" CHECK ("productName" = upper("productName"));
ALTER TABLE "sales" ADD CONSTRAINT "sales_customerName_upper" CHECK ("customerName" = upper("customerName"));
ALTER TABLE "sale_payments" ADD CONSTRAINT "sale_payments_methodName_upper" CHECK ("methodName" = upper("methodName"));
