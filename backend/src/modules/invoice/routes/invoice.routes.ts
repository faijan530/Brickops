import { Router } from "express";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { InvoiceController } from "../controller/invoice.controller";

const router = Router();
const controller = new InvoiceController();

router.get("/:saleId", jwtAuthMiddleware, asyncHandler(controller.getBySaleId));
router.get("/:saleId/pdf", jwtAuthMiddleware, asyncHandler(controller.getPdfBySaleId));

export { router as invoiceRoutes };
