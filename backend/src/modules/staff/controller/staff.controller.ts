import { Request, Response } from "express";
import { StaffService } from "../service/staff.service";
import { successResponse } from "../../../shared/utils/api-response";
import { StatusCodes } from "http-status-codes";

export class StaffController {
  private readonly service = new StaffService();

  list = async (req: Request, res: Response): Promise<void> => {
    const filters = {
      page: req.query.page ? Number(req.query.page) : undefined,
      pageSize: req.query.pageSize ? Number(req.query.pageSize) : undefined,
      search: typeof req.query.search === "string" ? req.query.search : undefined,
      roleId: typeof req.query.roleId === "string" ? req.query.roleId : undefined,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      status: typeof req.query.status === "string" ? (req.query.status as any) : undefined
    };

    const data = await this.service.list(req.auth!.tenantId, filters);
    successResponse(res, "Staff list fetched successfully", data);
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getById(req.auth!.tenantId, String(req.params.id));
    successResponse(res, "Staff member fetched successfully", this.sanitizeStaff(data));
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const staff = await this.service.create(req.auth!.tenantId, req.auth!.userId, {
      ...req.body,
      ipAddress: req.ip
    });
    successResponse(res, "Staff member created successfully", this.sanitizeStaff(staff), StatusCodes.CREATED);
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const staff = await this.service.update(req.auth!.tenantId, String(req.params.id), req.auth!.userId, {
      ...req.body,
      ipAddress: req.ip
    });
    successResponse(res, "Staff member updated successfully", this.sanitizeStaff(staff));
  };

  toggleStatus = async (req: Request, res: Response): Promise<void> => {
    const staff = await this.service.update(req.auth!.tenantId, String(req.params.id), req.auth!.userId, {
      status: req.body.status,
      ipAddress: req.ip
    });
    successResponse(res, "Staff status updated successfully", this.sanitizeStaff(staff));
  };

  getOptionsRoles = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getOptionsRoles(req.auth!.tenantId);
    successResponse(res, "Roles list fetched successfully", data);
  };

  getOptionsPlants = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getOptionsPlants(req.auth!.tenantId);
    successResponse(res, "Plants list fetched successfully", data);
  };

  private sanitizeStaff(user: any) {
    if (!user) return user;
    const { passwordHash, ...sanitized } = user;
    return sanitized;
  }
}
