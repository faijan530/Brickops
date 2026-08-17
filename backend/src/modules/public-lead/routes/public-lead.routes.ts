import { Router } from "express";
import rateLimit from "express-rate-limit";
import { config } from "../../../core/config";
import { AppError } from "../../../core/exceptions/app-error";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { PublicLeadController } from "../controller/public-lead.controller";
import { publicLeadSchema } from "../validator/public-lead.validator";

const router = Router();
const controller = new PublicLeadController();

const leadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: config.NODE_ENV === "production" ? 8 : 100000,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => next(new AppError("Too many demo requests", 429, "PUBLIC_LEAD_RATE_LIMITED", { userMessage: "Too many requests. Please try again after a few minutes." }))
});

router.post("/leads", leadLimiter, validateRequest(publicLeadSchema), asyncHandler(controller.create));

export { router as publicLeadRoutes };
