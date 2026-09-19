import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { ProductionMasterController } from "../controller/production-master.controller";
import {
  createMachineSchema,
  createShiftSchema,
  listProductionMastersSchema,
  listProductionSupervisorsSchema,
  updateMachineSchema,
  updateShiftSchema
} from "../validator/production-master.validator";

const router = Router();
const controller = new ProductionMasterController();

router.use(jwtAuthMiddleware);

router.get(
  "/supervisors",
  validateRequest(listProductionSupervisorsSchema),
  asyncHandler(controller.listSupervisors)
);

router.get(
  "/machines",
  validateRequest(listProductionMastersSchema),
  asyncHandler(controller.listMachines)
);
router.post(
  "/machines",
  requireRoles("Owner", "Manager"),
  validateRequest(createMachineSchema),
  asyncHandler(controller.createMachine)
);
router.patch(
  "/machines/:id",
  requireRoles("Owner", "Manager"),
  validateRequest(updateMachineSchema),
  asyncHandler(controller.updateMachine)
);

router.get(
  "/shifts",
  validateRequest(listProductionMastersSchema),
  asyncHandler(controller.listShifts)
);
router.post(
  "/shifts",
  requireRoles("Owner", "Manager"),
  validateRequest(createShiftSchema),
  asyncHandler(controller.createShift)
);
router.patch(
  "/shifts/:id",
  requireRoles("Owner", "Manager"),
  validateRequest(updateShiftSchema),
  asyncHandler(controller.updateShift)
);

export { router as productionMasterRoutes };
