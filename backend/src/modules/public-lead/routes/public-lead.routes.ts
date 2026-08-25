import { Router } from "express";
import { publicLeadRateLimiter } from "../../../core/middleware/rate-limit.middleware";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { PublicLeadController } from "../controller/public-lead.controller";
import { publicLeadSchema } from "../validator/public-lead.validator";

const router = Router();
const controller = new PublicLeadController();

router.post("/leads", publicLeadRateLimiter, validateRequest(publicLeadSchema), asyncHandler(controller.create));

export { router as publicLeadRoutes };
