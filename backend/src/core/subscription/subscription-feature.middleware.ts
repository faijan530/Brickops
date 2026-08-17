import type { NextFunction, Request, Response } from "express";
import { AppError } from "../exceptions/app-error";
import { SubscriptionAccessService } from "./subscription-access.service";

const access = new SubscriptionAccessService();

export const requireSubscriptionFeature = (feature: string) => async (req: Request, _res: Response, next: NextFunction) => {
  try {
    if (!req.auth) return next(new AppError("Unauthorized", 401, "AUTH_UNAUTHORIZED"));
    await access.assertFeature(req.auth.tenantId, feature);
    next();
  } catch (error) {
    next(error);
  }
};
