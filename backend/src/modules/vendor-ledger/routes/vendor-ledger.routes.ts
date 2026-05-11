import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { VendorLedgerController } from "../controller/vendor-ledger.controller";
import { createAdjustmentSchema, listVendorLedgerSchema } from "../validator/vendor-ledger.validator";

const router = Router();
const controller = new VendorLedgerController();

router.get("/:vendorId", jwtAuthMiddleware, validateRequest(listVendorLedgerSchema), asyncHandler(controller.listByVendor));
router.post("/adjustments", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(createAdjustmentSchema), asyncHandler(controller.createAdjustment));

export { router as vendorLedgerRoutes };
