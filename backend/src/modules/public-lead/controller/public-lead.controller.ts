import type { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { PublicLeadService } from "../service/public-lead.service";

export class PublicLeadController {
  private readonly service = new PublicLeadService();

  create = async (req: Request, res: Response) => {
    const result = await this.service.create(req.body, {
      sourcePageHeader: typeof req.headers["x-brickops-source-page"] === "string" ? req.headers["x-brickops-source-page"] : undefined,
      referrerHeader: typeof req.headers.referer === "string" ? req.headers.referer : undefined
    });
    return successResponse(res, "Demo request received", result, 201);
  };
}
