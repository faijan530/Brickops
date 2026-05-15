import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { DamageEntryService } from "../service/damage-entry.service";
import { createDamageEntrySchema } from "../validator/damage-entry.validator";

export class DamageEntryController {
  private readonly service = new DamageEntryService();

  create = async (req: Request, res: Response) => {
    const input = req.body;
    const result = await this.service.create({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      ipAddress: req.ip,
      ...input
    });
    successResponse(res, result.reused ? "Damage entry already synced" : "Damage entry created", result.entry, result.reused ? 200 : StatusCodes.CREATED);
  };
}
