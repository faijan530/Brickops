import cors from "cors";
import express from "express";
import helmet from "helmet";
import hpp from "hpp";
import rateLimit from "express-rate-limit";
import { config } from "./core/config";
import { securityLogger } from "./core/logger";
import { sanitizeRequest } from "./core/security/sanitize";
import { slowApiLogger } from "./core/middleware/slow-api-logger";
import { errorHandler } from "./core/middleware/error-handler";
import { errorLoggerMiddleware } from "./core/middleware/error-logger.middleware";
import { correlationIdMiddleware } from "./core/middleware/correlation-id.middleware";
import { requestLoggerMiddleware } from "./core/middleware/request-logger.middleware";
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
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 200,
    handler: (req, res) => {
      securityLogger.rateLimited({ path: req.originalUrl, method: req.method, ip: req.ip });
      res.status(429).json({
        success: false,
        message: "Too many requests, please try again later.",
        errorCode: "RATE_LIMITED"
      });
    }
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(hpp());
app.use(sanitizeRequest);
app.use(correlationIdMiddleware);
app.use(slowApiLogger);
app.use(requestLoggerMiddleware);

app.get("/health", (_req, res) => successResponse(res, "OK", { status: "healthy" }));

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/tenants", tenantRoutes);
app.use("/api/v1/plants", plantRoutes);
app.use("/api/v1/onboarding", onboardingRoutes);

app.use(errorLoggerMiddleware);
app.use(errorHandler);

export { app };
