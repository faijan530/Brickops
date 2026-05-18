import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { ProductionRecipeService } from "../service/production-recipe.service";

export class ProductionRecipeController {
  private readonly service = new ProductionRecipeService();

  list = async (req: Request, res: Response) => {
    const hasAdvancedQuery =
      req.query.page !== undefined ||
      req.query.pageSize !== undefined ||
      req.query.search !== undefined ||
      req.query.isDefault !== undefined ||
      req.query.isActive !== undefined;

    const result = await this.service.list({
      tenantId: req.auth!.tenantId,
      page: typeof req.query.page === "number" ? req.query.page : (typeof req.query.page === "string" ? Number(req.query.page) : undefined),
      pageSize: typeof req.query.pageSize === "number" ? req.query.pageSize : (typeof req.query.pageSize === "string" ? Number(req.query.pageSize) : undefined),
      search: typeof req.query.search === "string" ? req.query.search : undefined,
      brickSizeId: typeof req.query.brickSizeId === "string" ? req.query.brickSizeId : undefined,
      isDefault: typeof req.query.isDefault === "boolean" ? req.query.isDefault : undefined,
      isActive: typeof req.query.isActive === "boolean" ? req.query.isActive : undefined
    });
    successResponse(
      res,
      "Production recipes fetched",
      hasAdvancedQuery ? result : result.items
    );
  };

  findById = async (req: Request, res: Response) => {
    const row = await this.service.findById(req.auth!.tenantId, req.params.id as string);
    successResponse(res, "Production recipe fetched", row);
  };

  create = async (req: Request, res: Response) => {
    const created = await this.service.create({
      tenantId: req.auth!.tenantId,
      createdBy: req.auth!.userId,
      ipAddress: req.ip,
      ...req.body
    });
    successResponse(res, "Production recipe created", created, StatusCodes.CREATED);
  };

  update = async (req: Request, res: Response) => {
    const updated = await this.service.update({
      tenantId: req.auth!.tenantId,
      recipeId: req.params.id,
      userId: req.auth!.userId,
      ipAddress: req.ip,
      ...req.body
    });
    successResponse(res, "Production recipe updated", updated);
  };
}
