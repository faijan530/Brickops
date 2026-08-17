import express, { Router } from "express";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { BillingWebhookController } from "../controller/billing-webhook.controller";

const router = Router();
const controller = new BillingWebhookController();

router.post(
  "/payments/razorpay",
  express.raw({ type: "application/json", limit: "256kb" }),
  asyncHandler(controller.razorpay)
);

export { router as billingWebhookRoutes };
