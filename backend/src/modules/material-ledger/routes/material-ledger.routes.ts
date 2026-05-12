import { Router } from "express";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { MaterialLedgerController } from "../controller/material-ledger.controller";
import { listMaterialLedgerSchema } from "../validator/material-ledger.validator";
const router = Router(); const controller = new MaterialLedgerController();
router.get("/", jwtAuthMiddleware, validateRequest(listMaterialLedgerSchema), asyncHandler(controller.list));
export { router as materialLedgerRoutes };

