import { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { CustomerCommunicationService } from "../service/customer-communication.service";

export class CustomerCommunicationController {
  private readonly service = new CustomerCommunicationService();

  reminderPreview = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.reminderPreview(req.auth!.tenantId, req.auth!.userId, req.body.customerId);
    successResponse(res, "Outstanding reminder preview prepared", data);
  };

  shareStarted = async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.recordShareStarted({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      type: req.body.type,
      entityId: req.body.entityId,
      ipAddress: req.ip
    });
    successResponse(res, "Share initiation recorded", data);
  };
}
