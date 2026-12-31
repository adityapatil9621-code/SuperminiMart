
import crypto from "node:crypto";
import { prisma } from "../../config/database.js";
import { indexProduct } from "../products/product-search.service.js";

const ALLOWED_UNITS = new Set([
  "piece", "kg", "g", "litre", "ml",
  "pack", "packet", "dozen", "bottle",
  "box", "jar", "tin", "tray", "bunch",
]);

const MAX_ROWS = 2000;

// In-memory preview cache. For a multi-instance production deployment,
// replace this with Redis-backed storage.
const previews = new Map();

const REQUIRED_COLUMNS = [
  "product_name",
  "category",
  "sku",
  "variant_name",
  "unit",
  "mrp",
  "selling_price",
  "opening_stock",
];

function normalize(value) {
  return String(value ?? "").trim();
}

function normalizeHeader(value) {
  return normalize(value)
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

function wholeNumber(value) {
  if (value === null || value === undefined || normalize(value) === "") {
    return null;
  }

  const number = Number(value);

  return Number.isSafeInteger(number) ? number : null;
}

function rowError(row, message) {
  return { row, message };
}

export async function parseImportFile(buffer, extension) {
  const XLSX = await import("xlsx");

  let workbook;

  const supportedExtensions = [".csv", ".xlsx", ".numbers"];

  if (!supportedExtensions.includes(extension)) {
      const error = new Error(
         "Only .xlsx, .csv and .numbers files are supported."
      );
      error.status = 400;
      throw error;
 }

  workbook = XLSX.read(buffer, {
      type: "buffer",
     raw: false,
     cellDates: false,
   });

  const sheetName = workbook.SheetNames[0];

  if (!sheetName) {
    const error = new Error("The uploaded file is empty.");
    error.status = 400;
    throw error;
  }

  const sheet = workbook.Sheets[sheetName];

  const rows = XLSX.utils.sheet_to_json(sheet, {
    defval: "",
    raw: false,
  });

  if (rows.length === 0) {
    const error = new Error("No product rows found.");
    error.status = 400;
    throw error;
  }

  if (rows.length > MAX_ROWS) {
    const error = new Error(`Maximum ${MAX_ROWS} rows allowed per import.`);
    error.status = 400;
    throw error;
  }

  const normalizedRows = rows.map((row) => {
    const normalized = {};

    for (const [key, value] of Object.entries(row)) {
      normalized[normalizeHeader(key)] = value;
    }

    return normalized;
  });

  const headers = Object.keys(normalizedRows[0]);

  const missing = REQUIRED_COLUMNS.filter(
    (column) => !headers.includes(column)
  );

  if (missing.length) {
    const error = new Error(
      `Missing columns: ${missing.join(", ")}`
    );
    error.status = 400;
    throw error;
  }

  return normalizedRows;
}

export async function validateImportRows(rows) {
  const categories = await prisma.category.findMany({
    where: { isActive: true },
    select: { id: true, name: true },
  });

  const categoryMap = new Map();

  for (const category of categories) {
     // Accept category name
     categoryMap.set(
        category.name.trim().toLowerCase(),
        category.id
      );

  // Also accept category UUID
     categoryMap.set(
         category.id.toLowerCase(),
         category.id
     );
  }

  const skus = rows.map((row) => normalize(row.sku).toUpperCase());

  const existingVariants = await prisma.productVariant.findMany({
    where: { sku: { in: skus } },
    select: { sku: true },
  });

  const existingSkuSet = new Set(
    existingVariants.map((variant) => variant.sku.toUpperCase())
  );

  const seenSkus = new Set();

  const valid = [];
  const invalid = [];

  rows.forEach((row, index) => {
    const rowNumber = index + 2;
    const errors = [];

    const productName = normalize(row.product_name);
    const brand = normalize(row.brand);
    const categoryName = normalize(row.category);
    const sku = normalize(row.sku);
    const variantName = normalize(row.variant_name);
    const unit = normalize(row.unit).toLowerCase();
    const description = normalize(row.description);

    const mrp = wholeNumber(row.mrp);
    const sellingPrice = wholeNumber(row.selling_price);
    const stock = wholeNumber(row.opening_stock);

    const categoryId = categoryMap.get(categoryName.trim().toLowerCase());

    if (!productName) errors.push("Product name is required.");
    if (!categoryName) errors.push("Category is required.");
    else if (!categoryId) errors.push(`Category "${categoryName}" not found.`);

    if (!sku) errors.push("SKU is required.");

    const normalizedSku = sku.toUpperCase();

    if (normalizedSku && existingSkuSet.has(normalizedSku)) {
      errors.push("SKU already exists in the database.");
    }

    if (normalizedSku && seenSkus.has(normalizedSku)) {
      errors.push("Duplicate SKU in uploaded file.");
    }

    if (normalizedSku) seenSkus.add(normalizedSku);

    if (!variantName) errors.push("Variant name is required.");

    if (!ALLOWED_UNITS.has(unit)) {
      errors.push(`Unsupported unit "${unit}".`);
    }

    if (mrp === null || mrp < 1) {
      errors.push("MRP must be a whole rupee amount of at least ₹1.");
    }

    if (sellingPrice === null || sellingPrice < 1) {
      errors.push("Selling price must be a whole rupee amount of at least ₹1.");
    }

    if (
      mrp !== null &&
      sellingPrice !== null &&
      sellingPrice > mrp
    ) {
      errors.push("Selling price cannot exceed MRP.");
    }

    if (stock === null || stock < 0) {
      errors.push("Opening stock must be a whole number of 0 or more.");
    }

    if (errors.length) {
      invalid.push({
        row: rowNumber,
        sku,
        productName,
        errors,
      });
    } else {
      valid.push({
        row: rowNumber,
        productName,
        brand,
        categoryId,
        description,
        sku,
        variantName,
        unit,
        mrpPaise: mrp * 100,
        pricePaise: sellingPrice * 100,
        stockOnHand: stock,
      });
    }
  });

  return { valid, invalid };
}

export async function createImportPreview(rows) {
  const { valid, invalid } = await validateImportRows(rows);

  const token = crypto.randomUUID();

  previews.set(token, {
    valid,
    createdAt: Date.now(),
  });

  // Preview tokens expire after 15 minutes.
  setTimeout(() => previews.delete(token), 15 * 60 * 1000).unref?.();

  return {
    token,
    totalRows: rows.length,
    validCount: valid.length,
    invalidCount: invalid.length,
    valid: valid.slice(0, 200),
    invalid: invalid.slice(0, 500),
  };
}

export async function commitImport(token) {
  const preview = previews.get(token);

  if (!preview) {
    const error = new Error("Import preview expired. Upload the file again.");
    error.status = 400;
    throw error;
  }

  previews.delete(token);

  // Revalidate before committing to catch SKUs added since preview.
  const latestRows = preview.valid.map((item) => ({
    product_name: item.productName,
    brand: item.brand,
    category: item.categoryId,
    description: item.description,
    sku: item.sku,
    variant_name: item.variantName,
    unit: item.unit,
    mrp: item.mrpPaise / 100,
    selling_price: item.pricePaise / 100,
    opening_stock: item.stockOnHand,
  }));

  const latest = await validateImportRows(latestRows);

  const failures = [];
  let imported = 0;

  for (const item of latest.valid) {
    try {
      const createdProductId = await prisma.$transaction(async (tx) => {
        const category = await tx.category.findUnique({
          where: { id: item.categoryId },
          select: { id: true, isActive: true },
        });

        if (!category?.isActive) {
          throw new Error("Category is no longer active.");
        }

        const slugBase = item.productName
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");

        const slug = `${slugBase}-${crypto.randomUUID().slice(0, 8)}`;

        const createdProduct = await tx.product.create({
          data: {
            name: item.productName,
            slug,
            brand: item.brand || null,
            description: item.description || null,
            categoryId: item.categoryId,
            variants: {
              create: {
                sku: item.sku,
                name: item.variantName,
                unit: item.unit,
                mrpPaise: item.mrpPaise,
                pricePaise: item.pricePaise,
                stockOnHand: item.stockOnHand,
              },
            },
          },
        });
        return createdProduct.id;
      });

      imported++;
      indexProduct(createdProductId).catch((error) => {
        console.error("Elasticsearch bulk-import indexing failed:", error.message);
      });
    } catch (error) {
      failures.push({
        row: item.row,
        sku: item.sku,
        message: error.code === "P2002"
          ? "Duplicate SKU or product slug."
          : error.message,
      });
    }
  }

  // Include rows invalidated by changes since preview.
  failures.push(
    ...latest.invalid.map((item) => ({
      row: item.row,
      sku: item.sku,
      message: item.errors.join(" "),
    }))
  );

  return {
    imported,
    failed: failures.length,
    failures,
  };
}
