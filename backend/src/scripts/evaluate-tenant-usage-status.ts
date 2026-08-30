import { Prisma } from "@prisma/client";
import { prisma } from "../core/prisma/client";

function tenantArg() {
  const token = process.argv.slice(2).find((arg) => arg.startsWith("--tenant="));
  if (!token) return null;
  const tenantId = token.slice("--tenant=".length).trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(tenantId)) {
    throw new Error("--tenant must be a UUID");
  }
  return tenantId;
}

async function main() {
  const tenantId = tenantArg();
  const rows = await prisma.$queryRaw<Array<{ refreshed: number }>>(Prisma.sql`
    SELECT public."brickops_refresh_tenant_usage_status"(${tenantId}::uuid) AS refreshed
  `);
  console.log(JSON.stringify({ tenantId, refreshed: Number(rows[0]?.refreshed ?? 0) }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack ?? error.message : error);
  process.exitCode = 1;
}).finally(async () => prisma.$disconnect());
