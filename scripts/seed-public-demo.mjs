import bcrypt from "bcryptjs";
import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();
const email = process.env.DEMO_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.DEMO_ADMIN_PASSWORD;

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error("DEMO_ADMIN_EMAIL must be a valid email address.");
}
if (!password || Buffer.byteLength(password, "utf8") < 20) {
  throw new Error("DEMO_ADMIN_PASSWORD must contain at least 20 UTF-8 bytes.");
}

const products = [
  { sku: "DEMO-1001", name: "Industrial Pressure Gauge", category: "Instrumentation", price: "48.50", stock: 120, description: "Fictional demo item: stainless steel pressure gauge for industrial systems.", tags: ["demo", "instrumentation"] },
  { sku: "DEMO-1002", name: "Stainless Ball Valve", category: "Valves & Fittings", price: "34.75", stock: 85, description: "Fictional demo item: full-port stainless ball valve with PTFE seats.", tags: ["demo", "valves"] },
  { sku: "DEMO-1003", name: "Cable Tie Pack", category: "Electrical", price: "18.90", stock: 340, description: "Fictional demo item: UV-resistant nylon cable ties for sample inventory.", tags: ["demo", "electrical"] },
  { sku: "DEMO-1004", name: "DIN Rail Power Supply", category: "Power Systems", price: "79.00", stock: 45, description: "Fictional demo item: 24V power supply for control cabinets.", tags: ["demo", "power"] },
  { sku: "DEMO-1005", name: "Digital Multimeter", category: "Testing Equipment", price: "112.25", stock: 8, description: "Fictional demo item: True RMS multimeter for diagnostics.", tags: ["demo", "testing"] },
];

try {
  const passwordHash = await bcrypt.hash(password, 12);
  const admin = await prisma.user.upsert({
    where: { email },
    update: { name: "CatalogPulse Demo Admin", passwordHash, role: Role.ADMIN },
    create: { name: "CatalogPulse Demo Admin", email, passwordHash, role: Role.ADMIN },
  });

  for (const product of products) {
    await prisma.product.upsert({
      where: { sku: product.sku },
      update: product,
      create: product,
    });
  }

  const existing = await prisma.auditLog.findFirst({ where: { action: "DEMO_SEED" } });
  if (!existing) {
    await prisma.auditLog.create({
      data: {
        action: "DEMO_SEED",
        entity: "Product",
        details: `Created ${products.length} fictional public-demo products.`,
        userId: admin.id,
      },
    });
  }
} finally {
  await prisma.$disconnect();
}
