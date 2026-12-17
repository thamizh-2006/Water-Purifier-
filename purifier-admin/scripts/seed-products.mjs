import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, "..");
const seedPath = path.resolve(projectRoot, "..", "scripts", "seed-data.json");
const imageMapPath = path.resolve(projectRoot, "..", "scripts", "product-images.json");

const catalog = [
  ["purifier", "RO Purifier", "Advanced reverse-osmosis purifier for safe everyday drinking water.", 12999, 10999],
  ["purifier", "UV Purifier", "Ultraviolet purifier for clear municipal water with low maintenance.", 9999, 8499],
  ["purifier", "RO+UV Purifier", "Combined reverse-osmosis and ultraviolet purification system.", 16999, 14999],
  ["purifier", "Copper Purifier", "RO purification with a copper-enriched storage cartridge.", 18999, 16499],
  ["purifier", "Alkaline Purifier", "Alkaline RO purifier for balanced, mineral-rich drinking water.", 19999, 17499],
  ["purifier", "UF Purifier", "Low-pressure ultrafiltration purifier with no water wastage.", 7999, 6799],
  ["purifier", "Wall Mount Purifier", "Compact wall-mounted purifier for kitchens and offices.", 11999, 9999],
  ["purifier", "Table Top Purifier", "Portable tabletop purifier for counters and small spaces.", 10999, 9199],
  ["purifier", "Hot and Cold Purifier", "Purifier with temperature-controlled hot and cold dispensing.", 24999, 21999],
  ["purifier", "Commercial Purifier", "High-capacity purifier for restaurants and shared workplaces.", 34999, 30999],
  ["purifier", "Large Tank Purifier", "RO purifier with extra-large storage for family use.", 15999, 13999],

  ["dispenser", "Floor Water Dispenser", "Hot and cold floor-standing water dispenser.", 8999, 7499],
  ["dispenser", "Tabletop Dispenser", "Compact tabletop hot and cold dispenser.", 6999, 5799],
  ["dispenser", "Bottom Load Dispenser", "Bottom-load dispenser with no heavy bottle lifting.", 11999, 9999],
  ["dispenser", "Top Load Dispenser", "Simple top-load dispenser for standard water cans.", 7499, 6249],
  ["dispenser", "Hot Water Dispenser", "Dedicated hot-water dispenser for tea and cooking.", 6499, 5399],
  ["dispenser", "Cold Water Dispenser", "High-performance chilled-water dispenser.", 7999, 6699],
  ["dispenser", "Touchless Dispenser", "Contact-free dispenser for hygienic shared use.", 14999, 12999],
  ["dispenser", "Office Dispenser", "Reliable dispenser designed for office water use.", 9999, 8499],
  ["dispenser", "Stainless Steel Dispenser", "Corrosion-resistant stainless steel water dispenser.", 13999, 11999],
  ["dispenser", "Mini Dispenser", "Compact dispenser for bedrooms and small kitchens.", 4999, 4199],
  ["dispenser", "Commercial Dispenser", "Heavy-duty dispenser for shops and waiting areas.", 17999, 15499],

  ["pump", "Booster Pump", "Low-noise booster pump for stable purifier pressure.", 3499, 2899],
  ["pump", "RO Booster Pump", "High-pressure pump for consistent RO filtration.", 3999, 3299],
  ["pump", "Diaphragm Pump", "Compact diaphragm pump for water dispenser systems.", 2999, 2499],
  ["pump", "Submersible Pump", "Submersible transfer pump for tanks and sumps.", 4499, 3699],
  ["pump", "Mini Booster Pump", "Small booster pump for individual purifier units.", 2499, 2099],
  ["pump", "Peristaltic Pump", "Precision dosing pump for water treatment accessories.", 3299, 2699],
  ["pump", "Self Priming Pump", "Self-priming transfer pump for easy installation.", 5499, 4599],
  ["pump", "Commercial Booster Pump", "High-flow booster pump for commercial purification.", 7999, 6699],
  ["pump", "Inline Pump", "Inline pump for compact purification installations.", 2799, 2299],
  ["pump", "Pressure Pump", "Pressure pump for consistent supply to multiple taps.", 5999, 4999],
  ["pump", "Dosing Pump", "Adjustable dosing pump for treatment chemicals.", 4299, 3599],

  ["filter", "Sediment Filter", "Replaceable sediment filter for coarse particle removal.", 799, 599],
  ["filter", "Carbon Filter", "Activated carbon filter for odor and chlorine reduction.", 1199, 899],
  ["filter", "RO Membrane", "High-quality reverse-osmosis membrane cartridge.", 2499, 1999],
  ["filter", "UF Membrane", "Ultrafiltration membrane for low-pressure purification.", 1899, 1499],
  ["filter", "Alkaline Cartridge", "Mineral and alkaline balancing filter cartridge.", 2199, 1799],
  ["filter", "Copper Cartridge", "Copper-infused cartridge for copper mineral support.", 1999, 1599],
  ["filter", "UV Lamp", "Replacement ultraviolet lamp for purifier disinfection.", 1499, 1199],
  ["filter", "Pre Filter", "Protective pre-filter for inlet sediment removal.", 699, 499],
  ["filter", "Post Carbon Filter", "Post-carbon polishing filter for better taste.", 1299, 999],
  ["filter", "TDS Cartridge", "TDS control cartridge for balanced water taste.", 1699, 1399],
  ["filter", "Filter Combo Pack", "Complete sediment, carbon and polishing filter pack.", 2999, 2399],

  ["spare", "Inline Faucet", "Durable inline faucet for purifier dispensing.", 599, 449],
  ["spare", "Storage Tank", "Food-grade water storage tank for RO purifiers.", 2999, 2499],
  ["spare", "Float Valve", "Automatic float valve for controlled tank filling.", 499, 399],
  ["spare", "Low Pressure Switch", "Low-pressure protection switch for booster pumps.", 699, 549],
  ["spare", "High Pressure Switch", "High-pressure safety switch for purifier pumps.", 799, 599],
  ["spare", "Flow Restrictor", "Flow control restrictor for RO membrane systems.", 399, 299],
  ["spare", "SMPS Adapter", "Stable power adapter for purifier control boards.", 999, 799],
  ["spare", "Solenoid Valve", "Automatic solenoid valve for RO water control.", 1299, 999],
  ["spare", "Installation Kit", "Complete tubing and fitting kit for purifier installation.", 1499, 1199],
  ["spare", "Tap Adapter", "Universal adapter for purifier tap installation.", 349, 249],
  ["spare", "Pressure Gauge", "Inline pressure gauge for RO system monitoring.", 899, 699],
];

async function readJson(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT" && fallback !== undefined) return fallback;
    throw error;
  }
}

const products = catalog.map(([category, name, description, retailPrice, wholesalePrice], index) => {
  const productId = `${category}-${String(index + 1).padStart(2, "0")}`;
  return {
    productId,
    name,
    category,
    description,
    retailPrice,
    wholesalePrice,
  };
});

const imageMap = await readJson(imageMapPath, {});
for (const product of products) {
  product.imageUrl = typeof imageMap[product.productId] === "string"
    ? imageMap[product.productId]
    : "";
  delete product.wholesalePrice;
  product.retailPrice = product.retailPrice;
}

await fs.writeFile(seedPath, `${JSON.stringify(products, null, 2)}\n`, "utf8");

const wholesale = catalog.map(([, name], index) => {
  const category = catalog[index][0];
  return {
    productId: `${category}-${String(index + 1).padStart(2, "0")}`,
    price: catalog[index][4],
  };
});
const wholesalePath = path.resolve(projectRoot, "..", "scripts", "wholesale-prices.json");
await fs.writeFile(wholesalePath, `${JSON.stringify(wholesale, null, 2)}\n`, "utf8");

if (process.argv.includes("--write")) {
  const admin = await import("firebase-admin");
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) {
    throw new Error("Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY");
  }
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert({ projectId, clientEmail, privateKey }),
    });
  }
  const db = admin.firestore();
  const batch = db.batch();
  for (const product of products) {
    batch.set(db.collection("products").doc(product.productId), product, { merge: true });
  }
  for (const item of wholesale) {
    batch.set(db.collection("wholesalePrices").doc(item.productId), { price: item.price }, { merge: true });
  }
  await batch.commit();
  console.log(`Seeded ${products.length} products and wholesale prices.`);
} else {
  console.log(`Generated ${products.length} products in scripts/seed-data.json`);
  console.log("Run with --write to seed Firestore using service-account environment variables.");
}
