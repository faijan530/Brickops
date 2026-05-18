import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { CustomerController } from "../controller/customer.controller";
import { createCustomerSchema, deleteCustomerSchema, getCustomerByIdSchema, listCustomerSchema, updateCustomerSchema } from "../validator/customer.validator";

const router = Router();
const controller = new CustomerController();

router.post("/", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(createCustomerSchema), asyncHandler(controller.create));
router.get("/", jwtAuthMiddleware, validateRequest(listCustomerSchema), asyncHandler(controller.list));
router.get("/:id", jwtAuthMiddleware, validateRequest(getCustomerByIdSchema), asyncHandler(controller.getById));
router.patch("/:id", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(updateCustomerSchema), asyncHandler(controller.update));
router.delete("/:id", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(deleteCustomerSchema), asyncHandler(controller.remove));

export { router as customerRoutes };
