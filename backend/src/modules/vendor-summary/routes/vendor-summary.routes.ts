import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { VendorSummaryController } from "../controller/vendor-summary.controller";
import { vendorSummaryByVendorSchema, vendorSummaryListSchema } from "../validator/vendor-summary.validator";

const router = Router();
const controller = new VendorSummaryController();

router.get("/dashboard", jwtAuthMiddleware, asyncHandler(controller.getDashboard));
router.get("/:vendorId", jwtAuthMiddleware, validateRequest(vendorSummaryByVendorSchema), asyncHandler(controller.getByVendor));
router.get("/", jwtAuthMiddleware, validateRequest(vendorSummaryListSchema), asyncHandler(controller.listOutstanding));

export { router as vendorSummaryRoutes };
