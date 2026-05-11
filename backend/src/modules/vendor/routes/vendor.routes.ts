import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { VendorController } from "../controller/vendor.controller";
import { createVendorSchema, deleteVendorSchema, listVendorsSchema, updateVendorSchema } from "../validator/vendor.validator";

const router = Router();
const controller = new VendorController();

router.post("/", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(createVendorSchema), asyncHandler(controller.create));
router.get("/", jwtAuthMiddleware, validateRequest(listVendorsSchema), asyncHandler(controller.list));
router.get("/:id", jwtAuthMiddleware, validateRequest(deleteVendorSchema), asyncHandler(controller.getById));
router.patch("/:id", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(updateVendorSchema), asyncHandler(controller.update));
router.delete("/:id", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(deleteVendorSchema), asyncHandler(controller.remove));

export { router as vendorRoutes };
