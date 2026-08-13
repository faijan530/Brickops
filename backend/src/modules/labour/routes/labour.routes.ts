import { Router } from "express";
import { LabourController } from "../controller/labour.controller";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { validateRequest } from "../../../core/middleware/validate-request";
import {
  createLabourSchema,
  updateLabourSchema,
  listLabourSchema,
  createWorkEntrySchema,
  bulkWorkEntrySchema,
  listWorkEntriesSchema,
  reverseWorkEntrySchema,
  createLabourPaymentSchema,
  listLabourPaymentsSchema,
  reverseLabourPaymentSchema,
  listLedgerSchema,
  overviewSchema,
  reportQuerySchema
} from "../validator/labour.validator";

const router = Router();
const controller = new LabourController();

router.use(jwtAuthMiddleware);

// Overview & Reports
router.get("/overview", validateRequest(overviewSchema), asyncHandler(controller.getOverview));
router.get("/reports/outstanding", validateRequest(reportQuerySchema), asyncHandler(controller.getOutstandingReport));
router.get("/reports/category-cost", validateRequest(reportQuerySchema), asyncHandler(controller.getCategoryCostReport));

// Labour Master CRUD
router.get("/master", validateRequest(listLabourSchema), asyncHandler(controller.listLabours));
router.post("/master", requireRoles("Owner", "Manager", "Supervisor"), validateRequest(createLabourSchema), asyncHandler(controller.createLabour));
router.get("/master/:id", asyncHandler(controller.getLabourById));
router.patch("/master/:id", requireRoles("Owner", "Manager"), validateRequest(updateLabourSchema), asyncHandler(controller.updateLabour));

// Work Entries
router.get("/work", validateRequest(listWorkEntriesSchema), asyncHandler(controller.listWorkEntries));
router.post("/work", requireRoles("Owner", "Manager", "Supervisor"), validateRequest(createWorkEntrySchema), asyncHandler(controller.createWorkEntry));
router.post("/work/bulk", requireRoles("Owner", "Manager", "Supervisor"), validateRequest(bulkWorkEntrySchema), asyncHandler(controller.createBulkWorkEntries));
router.post("/work/:id/reverse", requireRoles("Owner", "Manager"), validateRequest(reverseWorkEntrySchema), asyncHandler(controller.reverseWorkEntry));

// Payments
router.get("/payments", validateRequest(listLabourPaymentsSchema), asyncHandler(controller.listPayments));
router.post("/payments", requireRoles("Owner", "Manager", "Accountant", "Supervisor"), validateRequest(createLabourPaymentSchema), asyncHandler(controller.createPayment));
router.post("/payments/:id/reverse", requireRoles("Owner", "Manager", "Accountant"), validateRequest(reverseLabourPaymentSchema), asyncHandler(controller.reversePayment));

// Ledger History
router.get("/:id/ledger", validateRequest(listLedgerSchema), asyncHandler(controller.getLedger));

export { router as labourRoutes };
