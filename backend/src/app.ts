import cors from "cors";
import express from "express";
import helmet from "helmet";
import hpp from "hpp";
import rateLimit from "express-rate-limit";
import pinoHttp from "pino-http";
import { config } from "./core/config";
import { logger } from "./core/logger/pino";
import { sanitizeRequest } from "./core/security/sanitize";
import { slowApiLogger } from "./core/middleware/slow-api-logger";
import { errorHandler } from "./core/middleware/error-handler";
import { authRoutes } from "./modules/auth/routes/auth.routes";
import { tenantRoutes } from "./modules/tenant/routes/tenant.routes";
import { plantRoutes } from "./modules/plant/routes/plant.routes";
import { onboardingRoutes } from "./modules/onboarding/routes/onboarding.routes";
import { successResponse } from "./shared/utils/api-response";

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: config.CORS_ORIGIN,
    credentials: true
  })
);
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 200 }));
app.use(express.json({ limit: "1mb" }));
app.use(hpp());
app.use(sanitizeRequest);
app.use(slowApiLogger);
app.use(
  pinoHttp({
    logger,
    customLogLevel: (_req, res, err) => {
      if (err || res.statusCode >= 500) return "error";
      if (res.statusCode >= 400) return "warn";
      return "info";
    }
  })
);

app.get("/health", (_req, res) => successResponse(res, "OK", { status: "healthy" }));

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/tenants", tenantRoutes);
app.use("/api/v1/plants", plantRoutes);
app.use("/api/v1/onboarding", onboardingRoutes);

app.use(errorHandler);

export { app };
