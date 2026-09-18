import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { PlantService } from "../service/plant.service";

export class PlantController {
  private readonly plantService = new PlantService();

  createPlant = async (req: Request, res: Response): Promise<void> => {
    const plant = await this.plantService.createPlant({
      tenantId: req.auth!.tenantId,
      createdByUserId: req.auth!.userId,
      ...req.body,
      ipAddress: req.ip
    });

    successResponse(res, "Plant created", plant, StatusCodes.CREATED);
  };

  listPlants = async (req: Request, res: Response): Promise<void> => {
    const plants = await this.plantService.listPlants(req.auth!.tenantId, req.auth!.userId, req.auth!.roleName);
    successResponse(res, "Plants fetched", plants);
  };

  updatePlant = async (req: Request, res: Response): Promise<void> => {
    const plant = await this.plantService.updatePlant({
      tenantId: req.auth!.tenantId,
      plantId: String(req.params.id),
      userId: req.auth!.userId,
      roleName: req.auth!.roleName,
      updates: req.body,
      ipAddress: req.ip
    });

    successResponse(res, "Plant updated", plant);
  };

  setDefaultPlant = async (req: Request, res: Response): Promise<void> => {
    const plant = await this.plantService.setDefaultPlant({
      tenantId: req.auth!.tenantId,
      plantId: String(req.params.id),
      userId: req.auth!.userId,
      roleName: req.auth!.roleName,
      ipAddress: req.ip
    });

    successResponse(res, "Default plant updated", plant);
  };
}
