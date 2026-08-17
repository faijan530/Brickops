import type { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { PlatformAdminAuthService } from "../service/platform-admin-auth.service";

export class PlatformAdminAuthController {
  private readonly service = new PlatformAdminAuthService();

  login = async (req: Request, res: Response) => {
    const data = await this.service.login({ ...req.body, ipAddress: req.ip, userAgent: req.headers["user-agent"] });
    successResponse(res, data.mfaRequired ? "MFA verification required" : "Platform admin login successful", data);
  };

  verifyMfa = async (req: Request, res: Response) => {
    const data = await this.service.verifyMfa({ ...req.body, ipAddress: req.ip, userAgent: req.headers["user-agent"] });
    successResponse(res, "MFA verified", data);
  };

  refresh = async (req: Request, res: Response) => {
    successResponse(res, "Platform admin token refreshed", await this.service.refresh(req.body.refreshToken));
  };

  logout = async (req: Request, res: Response) => {
    await this.service.logout({
      platformAdminId: req.platformAuth!.platformAdminId,
      sessionId: req.platformAuth!.sessionId,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"]
    });
    successResponse(res, "Platform admin logout successful", {});
  };
}
