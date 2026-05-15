import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Fixing invalid data...");
  await prisma.$executeRawUnsafe('DELETE FROM "MaterialAdjustment" WHERE "unitId" IS NULL');
  await prisma.$executeRawUnsafe('DELETE FROM "MaterialPurchase" WHERE "vendorId" IS NULL');
  console.log("Done.");
}

main()
  .catch(e => console.error(e))
  .finally(() => prisma.$disconnect());
