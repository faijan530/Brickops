import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { AuthService } from "../service/auth.service";

export class AuthController {
  private readonly authService = new AuthService();

  register = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.register({ ...req.body, ipAddress: req.ip });
    successResponse(
      res,
      "Registration successful",
      { tenant: result.tenant, owner: result.user, plant: result.plant },
      StatusCodes.CREATED
    );
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.login({
      ...req.body,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"]
    });

    successResponse(res, "Login successful", {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      sessionId: result.session.id,
      user: {
        id: result.user.id,
        tenantId: result.user.tenantId,
        fullName: result.user.fullName,
        email: result.user.email,
        mobile: result.user.mobile,
        role: result.user.role
      }
    });
  };

  logout = async (req: Request, res: Response): Promise<void> => {
    await this.authService.logout({
      sessionId: req.body.sessionId,
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      ipAddress: req.ip
    });

    successResponse(res, "Logout successful", {});
  };

  refresh = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.refresh(req.body.refreshToken, req.ip);
    successResponse(res, "Token refreshed", result);
  };
}