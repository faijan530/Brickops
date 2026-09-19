import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { AuthService } from "../service/auth.service";
import { PasswordRecoveryService } from "../service/password-recovery.service";
import { sessionService } from "../service/session.service";

export class AuthController {
  private readonly authService = new AuthService();
  private readonly passwordRecoveryService = new PasswordRecoveryService();

  register = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.register({
      ...req.body,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"]
    });

    successResponse(res, "Business account created successfully", result, StatusCodes.CREATED);
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.login({
      ...req.body,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"]
    });

    successResponse(res, "Login successful", result);
  };

  forgotPassword = async (req: Request, res: Response): Promise<void> => {
    const result = await this.passwordRecoveryService.requestRecovery(req.body);
    successResponse(res, result.message, {});
  };

  resetPassword = async (req: Request, res: Response): Promise<void> => {
    const result = await this.passwordRecoveryService.completeRecovery(req.body);
    successResponse(res, result.message, {});
  };

  logout = async (req: Request, res: Response): Promise<void> => {
    await this.authService.logout({
      sessionId: req.auth!.sessionId,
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

  getActivePlant = async (req: Request, res: Response): Promise<void> => {
    const result = await sessionService.getActivePlantContext({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      currentSessionId: req.auth!.sessionId
    });
    successResponse(res, "Active plant fetched", result);
  };

  setActivePlant = async (req: Request, res: Response): Promise<void> => {
    const result = await sessionService.setActivePlant({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      currentSessionId: req.auth!.sessionId,
      activePlantId: req.body.activePlantId,
      ipAddress: req.ip
    });
    successResponse(res, "Active plant updated", result);
  };

  listSessions = async (req: Request, res: Response): Promise<void> => {
    const result = await sessionService.listOwn({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      currentSessionId: req.auth!.sessionId
    });
    successResponse(res, "Sessions fetched", result);
  };

  revokeSession = async (req: Request, res: Response): Promise<void> => {
    const result = await sessionService.revokeOwn({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      sessionId: String(req.params.id),
      currentSessionId: req.auth!.sessionId,
      ipAddress: req.ip
    });
    successResponse(res, "Session revoked", result);
  };

  revokeOtherSessions = async (req: Request, res: Response): Promise<void> => {
    const result = await sessionService.revokeOthers({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      currentSessionId: req.auth!.sessionId,
      ipAddress: req.ip
    });
    successResponse(res, "Other sessions revoked", result);
  };
}