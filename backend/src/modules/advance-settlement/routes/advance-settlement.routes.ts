import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { AdvanceSettlementController } from "../controller/advance-settlement.controller";
import {
  listAdvanceSettlementsSchema,
  getAdvanceSettlementByIdSchema,
  reverseAdvanceSettlementSchema
} from "../validator/advance-settlement.validator";

const router = Router();
const controller = new AdvanceSettlementController();

router.get("/", jwtAuthMiddleware, validateRequest(listAdvanceSettlementsSchema), asyncHandler(controller.list));
router.get("/:id", jwtAuthMiddleware, validateRequest(getAdvanceSettlementByIdSchema), asyncHandler(controller.getById));
router.post("/:id/reverse", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(reverseAdvanceSettlementSchema), asyncHandler(controller.reverse));

export { router as advanceSettlementRoutes };
