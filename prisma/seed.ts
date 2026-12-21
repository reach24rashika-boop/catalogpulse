import bcrypt from "bcryptjs";
import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();

const DEMO_USERS: Array<{
  name: string;
  email: string;
  password: string;
  role: Role;
}> = [
  {
    name: "Rashika Yadav",
    email: "admin@catalogpulse.dev",
    password: "Password@123",
    role: Role.ADMIN,
  },
  {
    name: "Aarav Mehta",
    email: "manager@catalogpulse.dev",
    password: "Password@123",
    role: Role.MANAGER,
  },
  {
    name: "Neha Kapoor",
    email: "viewer@catalogpulse.dev",
    password: "Password@123",
    role: Role.VIEWER,
  },
];

const INITIAL_PRODUCTS = [
  {
    sku: "IND-1001",
    name: "Industrial Pressure Gauge 0-100 PSI",
    category: "Instrumentation",
    price: "48.50",
    stock: 120,
    description:
      "Glycerin-filled stainless steel pressure gauge calibrated for industrial hydraulic and pneumatic manifolds.",
    tags: ["instrumentation", "pressure", "industrial"],
  },
  {
    sku: "IND-1002",
    name: "304 Stainless Ball Valve 1-Inch",
    category: "Valves & Fittings",
    price: "34.75",
    stock: 85,
    description:
      "Full-port two-piece 304 stainless steel ball valve rated for 1000 WOG with PTFE seats.",
    tags: ["valves", "stainless-steel", "piping"],
  },
  {
    sku: "IND-1003",
    name: "Heavy-Duty Cable Tie Pack, 500ct",
    category: "Electrical",
    price: "18.90",
    stock: 340,
    description:
      "UV-resistant nylon 6/6 cable ties with 50 lb tensile strength for panel wiring and outdoor harnessing.",
    tags: ["electrical", "wiring", "fasteners"],
  },
  {
    sku: "IND-1004",
    name: "DIN Rail Power Supply 24V 5A",
    category: "Power Systems",
    price: "79.00",
    stock: 45,
    description:
      "120W single-phase switching power supply for control cabinets with overload and short-circuit protection.",
    tags: ["power-supply", "din-rail", "24v"],
  },
  {
    sku: "IND-1005",
    name: "Digital Multimeter True RMS",
    category: "Testing Equipment",
    price: "112.25",
    stock: 8,
    description:
      "CAT III 600V True-RMS multimeter with backlit LCD, continuity buzzer, and min/max capture.",
    tags: ["testing", "multimeter", "diagnostics"],
  },
  {
    sku: "IND-1006",
    name: "Safety Goggles Anti-Fog Clear",
    category: "PPE & Safety",
    price: "12.40",
    stock: 210,
    description:
      "ANSI Z87.1 rated indirect-vent polycarbonate goggles for chemical splash and debris protection.",
    tags: ["ppe", "safety", "eyewear"],
  },
  {
    sku: "IND-1007",
    name: "Nitrile Insulated Work Gloves (L)",
    category: "PPE & Safety",
    price: "9.95",
    stock: 400,
    description:
      "Micro-foam nitrile palm-coated grip gloves offering abrasion resistance for warehouse handling.",
    tags: ["ppe", "gloves", "warehouse"],
  },
  {
    sku: "IND-1008",
    name: "Cat6A Shielded Patch Cord 3m",
    category: "Networking",
    price: "11.20",
    stock: 180,
    description:
      "S/FTP 10GbE shielded Ethernet patch cable with snagless boots for high-density rack switches.",
    tags: ["networking", "cat6a", "ethernet"],
  },
  {
    sku: "IND-1009",
    name: "24-Port Managed Gigabit Switch",
    category: "Networking",
    price: "289.00",
    stock: 6,
    description:
      "Rackmount Layer-2 managed Gigabit switch with VLAN tagging, QoS, and 4 SFP fiber uplinks.",
    tags: ["networking", "switch", "rackmount"],
  },
  {
    sku: "IND-1010",
    name: "Thermal Barcode Label Roll 4x6",
    category: "Packaging",
    price: "22.50",
    stock: 150,
    description:
      "Direct thermal perforated shipping labels compatible with Zebra and standard industrial printers.",
    tags: ["packaging", "labels", "logistics"],
  },
  {
    sku: "IND-1011",
    name: "Brushless Cordless Drill 18V",
    category: "Power Tools",
    price: "149.99",
    stock: 9,
    description:
      "Compact brushless 18V hammer drill driver with 1/2-inch metal chuck and two-speed gearbox.",
    tags: ["power-tools", "cordless", "maintenance"],
  },
  {
    sku: "IND-1012",
    name: "Laser Distance Meter 50m",
    category: "Testing Equipment",
    price: "64.00",
    stock: 38,
    description:
      "Handheld laser measure with +/-1.5mm accuracy, Pythagoras mode, and backlit metric/imperial display.",
    tags: ["measurement", "laser", "site-survey"],
  },
];

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("The demo seed contains public credentials and cannot run in production.");
  }

  const passwordCache = new Map<string, string>();
  let adminUserId = "";

  for (const user of DEMO_USERS) {
    let passwordHash = passwordCache.get(user.password);
    if (!passwordHash) {
      passwordHash = await bcrypt.hash(user.password, 10);
      passwordCache.set(user.password, passwordHash);
    }

    const upserted = await prisma.user.upsert({
      where: { email: user.email },
      update: { name: user.name, role: user.role, passwordHash },
      create: {
        name: user.name,
        email: user.email,
        role: user.role,
        passwordHash,
      },
    });

    if (user.role === Role.ADMIN) {
      adminUserId = upserted.id;
    }
  }

  for (const item of INITIAL_PRODUCTS) {
    await prisma.product.upsert({
      where: { sku: item.sku },
      update: {
        name: item.name,
        category: item.category,
        price: item.price,
        stock: item.stock,
        description: item.description,
        tags: item.tags,
      },
      create: {
        sku: item.sku,
        name: item.name,
        category: item.category,
        price: item.price,
        stock: item.stock,
        description: item.description,
        tags: item.tags,
      },
    });
  }

  const existingLogs = await prisma.auditLog.count();
  if (existingLogs === 0 && adminUserId) {
    await prisma.auditLog.create({
      data: {
        action: "SEED_CATALOG",
        entity: "Product",
        details: `Seeded ${INITIAL_PRODUCTS.length} initial catalog items and 3 RBAC demo accounts.`,
        userId: adminUserId,
      },
    });
  }

  console.log("Seed completed: 3 RBAC users and 12 catalog products ready.");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
