import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const envPath = resolve(scriptDirectory, ".env.seed");
const seedPath = resolve(scriptDirectory, "seed-data.json");
const imageMapPath = resolve(scriptDirectory, "product-images.json");
const cfModel = "@cf/black-forest-labs/flux-1-schnell";

function parseArgs(argv) {
  const limitIndex = argv.indexOf("--limit");
  if (limitIndex === -1) return null;

  const value = Number(argv[limitIndex + 1]);
  if (!Number.isInteger(value) || value < 1) {
    throw new Error("--limit must be a positive integer");
  }
  return value;
}

function parseEnv(text) {
  const values = {};
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const separator = trimmed.indexOf("=");
    if (separator === -1) continue;

    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if (
      (value.startsWith("\"") && value.endsWith("\"")) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  }
  return values;
}

async function readJson(path, fallback) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    if (error?.code === "ENOENT" && fallback !== undefined) return fallback;
    throw error;
  }
}

function getProducts(seedData) {
  if (Array.isArray(seedData)) return seedData;
  if (Array.isArray(seedData.products)) return seedData.products;
  throw new Error("Seed data must be a JSON array or contain a products array");
}

function getProductId(product) {
  const id = product.productId ?? product.id;
  if (typeof id !== "string" && typeof id !== "number") {
    throw new Error("Product is missing productId or id");
  }
  return String(id);
}

function buildPrompt(product) {
  const name = String(product.name ?? "").trim();
  const category = String(product.category ?? "").trim();
  const description = String(product.description ?? "").trim();
  return `Realistic studio product photo of ${name}, ${category}. ${description}. Clean isolated product, white background, soft studio lighting, no text, no logos.`;
}

async function withRetries(operation, label) {
  let lastError;
  for (let attempt = 0; attempt <= 2; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt < 2) {
        const delay = 500 * (attempt + 1);
        console.error(`${label} failed (retry ${attempt + 1}/2).`);
        await new Promise((resolveDelay) => setTimeout(resolveDelay, delay));
      }
    }
  }
  throw lastError;
}

async function generateImage(prompt, env) {
  const endpoint =
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(env.CF_ACCOUNT_ID)}` +
    `/ai/run/${cfModel}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.CF_API_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ prompt }),
  });

  const body = await response.json().catch(() => null);
  if (!response.ok || body?.success === false) {
    throw new Error(`Cloudflare request failed with status ${response.status}`);
  }

  const image = body?.result?.image;
  if (typeof image !== "string" || image.length === 0) {
    throw new Error("Cloudflare response did not contain result.image");
  }
  return `data:image/png;base64,${image.replace(/^data:image\/[^;]+;base64,/, "")}`;
}

async function uploadImage(dataUri, env) {
  const endpoint =
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(env.CLOUDINARY_CLOUD_NAME)}/image/upload`;
  const form = new FormData();
  form.append("file", dataUri);
  form.append("upload_preset", env.CLOUDINARY_UPLOAD_PRESET);

  const response = await fetch(endpoint, {
    method: "POST",
    body: form,
  });

  const body = await response.json().catch(() => null);
  if (!response.ok || typeof body?.secure_url !== "string") {
    throw new Error(`Cloudinary upload failed with status ${response.status}`);
  }
  return body.secure_url;
}

async function saveImageMap(imageMap) {
  await mkdir(dirname(imageMapPath), { recursive: true });
  await writeFile(imageMapPath, `${JSON.stringify(imageMap, null, 2)}\n`, "utf8");
}

async function main() {
  const limit = parseArgs(process.argv.slice(2));
  const env = parseEnv(await readFile(envPath, "utf8"));

  const requiredVariables = [
    "CF_ACCOUNT_ID",
    "CF_API_TOKEN",
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_UPLOAD_PRESET",
  ];
  for (const key of requiredVariables) {
    if (!env[key]) throw new Error(`Missing ${key} in ${envPath}`);
  }

  const seedData = await readJson(seedPath);
  const products = getProducts(seedData);
  const imageMap = await readJson(imageMapPath, {});

  let processed = 0;
  for (const product of products) {
    if (limit !== null && processed >= limit) break;

    let productId;
    try {
      productId = getProductId(product);
    } catch (error) {
      console.error(error.message);
      continue;
    }

    if (typeof imageMap[productId] === "string" && imageMap[productId]) {
      console.log(`Skipping ${productId}: already generated`);
      continue;
    }

    processed += 1;
    try {
      const prompt = buildPrompt(product);
      const dataUri = await withRetries(
        () => generateImage(prompt, env),
        `Generate ${productId}`
      );
      const secureUrl = await withRetries(
        () => uploadImage(dataUri, env),
        `Upload ${productId}`
      );
      imageMap[productId] = secureUrl;
      await saveImageMap(imageMap);
      console.log(`Saved ${productId}`);
    } catch (error) {
      console.error(`Failed ${productId}: ${error.message}`);
    }
  }

  await saveImageMap(imageMap);
  console.log(`Finished. Processed ${processed} product(s).`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
