import { Request, Response } from "express";
import { LabourCategoryService } from "../service/labour-category.service";

export class LabourCategoryController {
  constructor(private readonly service: LabourCategoryService = new LabourCategoryService()) {}

  private getAuthInfo(req: Request) {
    const auth = req.auth || (req as any).user || {};
    const tenantId = auth.tenantId;
    const userId = auth.userId || auth.id;
    return { tenantId, userId };
  }

  create = async (req: Request, res: Response) => {
    const { tenantId, userId } = this.getAuthInfo(req);
    const result = await this.service.createCategory({
      tenantId,
      name: req.body.name,
      description: req.body.description,
      userId
    });
    res.status(201).json({ success: true, data: result });
  };

  list = async (req: Request, res: Response) => {
    const { tenantId } = this.getAuthInfo(req);
    const { status, search, page, pageSize } = req.query as any;
    const result = await this.service.listCategories({
      tenantId,
      status: status || undefined,
      search: search || undefined,
      page: Number(page) || 1,
      pageSize: Number(pageSize) || 50
    });
    res.json({ success: true, data: result });
  };

  getById = async (req: Request, res: Response) => {
    const { tenantId } = this.getAuthInfo(req);
    const result = await this.service.getCategoryById(tenantId, req.params.id as string);
    res.json({ success: true, data: result });
  };

  update = async (req: Request, res: Response) => {
    const { tenantId } = this.getAuthInfo(req);
    const result = await this.service.updateCategory(tenantId, req.params.id as string, req.body);
    res.json({ success: true, data: result });
  };

  updateStatus = async (req: Request, res: Response) => {
    const { tenantId } = this.getAuthInfo(req);
    const result = await this.service.updateStatus(tenantId, req.params.id as string, req.body.status);
    res.json({ success: true, data: result });
  };
}
