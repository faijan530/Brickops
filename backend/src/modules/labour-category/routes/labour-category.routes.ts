import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { LabourCategoryController } from "../controller/labour-category.controller";
import {
  createLabourCategorySchema,
  updateLabourCategorySchema,
  updateStatusSchema
} from "../validator/labour-category.validator";

const router = Router();
const controller = new LabourCategoryController();

router.use(jwtAuthMiddleware);

router.post("/", validateRequest(createLabourCategorySchema), asyncHandler(controller.create));
router.get("/", asyncHandler(controller.list));
router.get("/:id", asyncHandler(controller.getById));
router.patch("/:id", validateRequest(updateLabourCategorySchema), asyncHandler(controller.update));
router.patch("/:id/status", validateRequest(updateStatusSchema), asyncHandler(controller.updateStatus));

export const labourCategoryRoutes = router;
