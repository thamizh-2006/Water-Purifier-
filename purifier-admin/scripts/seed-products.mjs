import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import XLSX from "xlsx";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const dataDirectory = path.join(scriptDirectory, "data");
const spreadsheetPath = path.join(dataDirectory, "products_sheet.xlsx");
const imageMapPath = path.join(dataDirectory, "image_urls.json");
const serviceAccountPath = path.join(scriptDirectory, "serviceAccount.json");
const expectedIds = new Set(
  Array.from({ length: 55 }, (_, index) => `P${String(index + 1).padStart(3, "0")}`)
);
const requiredColumns = ["id", "name", "category", "description", "price"];
let privateKeyForRedaction = "";

function readCellText(value) {
  return value == null ? "" : String(value).trim();
}

function validateCatalog(rows, imageMap) {
  const errors = [];
  const headers = new Set(Object.keys(rows[0] ?? {}));
  const missingColumns = requiredColumns.filter((column) => !headers.has(column));
  if (missingColumns.length > 0) {
    errors.push(`Spreadsheet is missing required columns: ${missingColumns.join(", ")}.`);
  }
  if (rows.length !== expectedIds.size) {
    errors.push(`Expected exactly 55 product rows, found ${rows.length}.`);
  }
  if (!imageMap || typeof imageMap !== "object" || Array.isArray(imageMap)) {
    errors.push("Image map must be a JSON object keyed by product ID.");
  }

  const seenIds = new Set();
  const products = [];

  rows.forEach((row, index) => {
    const rowNumber = index + 2;
    const id = readCellText(row.id);

    if (!expectedIds.has(id)) {
      errors.push(`Row ${rowNumber}: unexpected or missing product ID "${id}".`);
    }
    if (seenIds.has(id)) {
      errors.push(`Row ${rowNumber}: duplicate product ID "${id}".`);
    }
    seenIds.add(id);

    const name = readCellText(row.name);
    const category = readCellText(row.category);
    if (!name) errors.push(`Row ${rowNumber} (${id || "no ID"}): name is empty.`);
    if (!category) errors.push(`Row ${rowNumber} (${id || "no ID"}): category is empty.`);

    const priceValue = row.price;
    const price = typeof priceValue === "number" ? priceValue : Number(readCellText(priceValue));
    if (!Number.isInteger(price) || price <= 0) {
      errors.push(`Row ${rowNumber} (${id || "no ID"}): price must be a positive integer.`);
    }

    const imageUrl = readCellText(imageMap?.[id]);
    if (!imageUrl) {
      errors.push(`${id || `Row ${rowNumber}`}: imageUrl is missing.`);
    } else {
      try {
        const parsedUrl = new URL(imageUrl);
        if (parsedUrl.protocol !== "https:") {
          errors.push(`${id}: imageUrl must use HTTPS.`);
        }
      } catch {
        errors.push(`${id}: imageUrl is not a valid URL.`);
      }
    }

    if (expectedIds.has(id) && name && category && Number.isInteger(price) && price > 0 && imageUrl) {
      products.push({
        id,
        name,
        category,
        description: readCellText(row.description),
        retailPrice: price,
        imageUrl,
      });
    }
  });

  for (const id of expectedIds) {
    if (!seenIds.has(id)) errors.push(`Spreadsheet is missing product ID ${id}.`);
  }

  if (errors.length > 0) {
    throw new Error(`Catalog validation failed:\n- ${errors.join("\n- ")}`);
  }

  return products;
}

async function readInputs() {
  const workbookBuffer = await fs.readFile(spreadsheetPath);
  const workbook = XLSX.read(workbookBuffer, { type: "buffer" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) throw new Error("The product spreadsheet has no worksheets.");

  const rows = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheetName], {
    defval: "",
    raw: true,
  });
  const imageMapText = await fs.readFile(imageMapPath, "utf8");
  let imageMap;
  try {
    imageMap = JSON.parse(imageMapText.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error("The image map is not valid JSON.");
  }

  return validateCatalog(rows, imageMap);
}

async function readServiceAccount() {
  let contents;
  try {
    contents = await fs.readFile(serviceAccountPath, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") {
      throw new Error(
        `Firebase service account key not found at ${serviceAccountPath}. Download it there, then rerun the script.`
      );
    }
    throw new Error(`Unable to read Firebase service account key at ${serviceAccountPath}.`);
  }

  let serviceAccount;
  try {
    serviceAccount = JSON.parse(contents.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error("Firebase service account key is not valid JSON.");
  }

  if (
    !serviceAccount ||
    typeof serviceAccount !== "object" ||
    typeof serviceAccount.project_id !== "string" ||
    typeof serviceAccount.client_email !== "string" ||
    typeof serviceAccount.private_key !== "string"
  ) {
    throw new Error("Firebase service account key is missing required credentials.");
  }

  privateKeyForRedaction = serviceAccount.private_key;
  return serviceAccount;
}

async function writeCatalog(products) {
  const serviceAccount = await readServiceAccount();
  if (getApps().length === 0) {
    initializeApp({ credential: cert(serviceAccount) });
  }

  const db = getFirestore();
  const productRefs = products.map(({ id }) => db.collection("products").doc(id));
  const existingProducts = await db.getAll(...productRefs);
  const writes = [];

  products.forEach((product, index) => {
    const existingCreatedAt = existingProducts[index].data()?.createdAt;
    writes.push({
      ref: productRefs[index],
      data: {
        name: product.name,
        category: product.category,
        description: product.description,
        retailPrice: product.retailPrice,
        imageUrl: product.imageUrl,
        createdAt: existingCreatedAt ?? FieldValue.serverTimestamp(),
        active: true,
      },
    });

    const wholesalePrice = Math.round((product.retailPrice * 0.8) / 10) * 10;
    writes.push({
      ref: db.collection("wholesalePrices").doc(product.id),
      data: { price: wholesalePrice },
    });
  });

  for (let offset = 0; offset < writes.length; offset += 500) {
    const batch = db.batch();
    for (const write of writes.slice(offset, offset + 500)) {
      batch.set(write.ref, write.data, { merge: true });
    }
    await batch.commit();
  }
}

async function main() {
  const products = await readInputs();
  await writeCatalog(products);

  const categoryCounts = new Map();
  for (const product of products) {
    categoryCounts.set(product.category, (categoryCounts.get(product.category) ?? 0) + 1);
  }

  console.log(`Seeded ${products.length} products and ${products.length} wholesale prices.`);
  console.log("Products per category:");
  for (const [category, count] of [...categoryCounts].sort(([left], [right]) => left.localeCompare(right))) {
    console.log(`- ${category}: ${count}`);
  }
  console.log("First 3 products:");
  for (const product of products.slice(0, 3)) {
    console.log(`- ${product.id}: ${product.name} (${product.category}, retail ${product.retailPrice})`);
  }
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : "Unknown error.";
  const safeMessage = privateKeyForRedaction
    ? message.split(privateKeyForRedaction).join("[redacted]")
    : message;
  console.error(`Product seeding failed: ${safeMessage}`);
  process.exitCode = 1;
});
