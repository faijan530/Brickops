import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { ActivityCategory, ActivityService } from "../service/activity.service";

export class ActivityController {
  private readonly service = new ActivityService();

  actors = async (req: Request, res: Response) => {
    const data = await this.service.listActors({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      roleName: req.auth!.roleName,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined
    });
    successResponse(res, "Activity actors fetched", data);
  };

  list = async (req: Request, res: Response) => {
    const data = await this.service.list({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      roleName: req.auth!.roleName,
      plantId: typeof req.query.plantId === "string" ? req.query.plantId : undefined,
      actorUserId: typeof req.query.userId === "string" ? req.query.userId : undefined,
      category: typeof req.query.category === "string" ? (req.query.category as ActivityCategory) : undefined,
      from: typeof req.query.from === "string" ? req.query.from : undefined,
      to: typeof req.query.to === "string" ? req.query.to : undefined,
      page: typeof req.query.page === "string" ? Number(req.query.page) : undefined,
      pageSize: typeof req.query.pageSize === "string" ? Number(req.query.pageSize) : undefined
    });

    successResponse(res, "Activity fetched", data);
  };
}
