import { PrismaClient } from "@prisma/client";
import { logger } from "../logger/pino";

export const prisma = new PrismaClient({
  log: ["warn", "error"]
});

prisma.$use(async (params, next) => {
  const startedAt = Date.now();
  const result = await next(params);
  const elapsed = Date.now() - startedAt;

  if (elapsed > 500) {
    logger.warn({ model: params.model, action: params.action, elapsed }, "Slow prisma query");
  }

  return result;
});