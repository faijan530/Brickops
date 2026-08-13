import { LabourCategoryRepository } from "../repository/labour-category.repository";
import { AppError } from "../../../core/exceptions/app-error";
import { EntityStatus } from "@prisma/client";

export class LabourCategoryService {
  constructor(private readonly repo: LabourCategoryRepository = new LabourCategoryRepository()) {}

  async createCategory(input: {
    tenantId: string;
    name: string;
    description?: string | null;
    userId: string;
  }) {
    const existing = await this.repo.findByName(input.tenantId, input.name);
    if (existing) {
      throw new AppError(`Labour category with name "${input.name.trim()}" already exists`, 409, "CATEGORY_ALREADY_EXISTS");
    }

    return this.repo.create({
      tenantId: input.tenantId,
      name: input.name,
      description: input.description,
      createdBy: input.userId
    });
  }

  async listCategories(input: {
    tenantId: string;
    status?: EntityStatus;
    search?: string;
    page: number;
    pageSize: number;
  }) {
    return this.repo.findMany(input);
  }

  async getCategoryById(tenantId: string, id: string) {
    const cat = await this.repo.findById(tenantId, id);
    if (!cat) {
      throw new AppError("Labour category not found", 404, "CATEGORY_NOT_FOUND");
    }
    return cat;
  }

  async updateCategory(tenantId: string, id: string, data: { name?: string; description?: string | null }) {
    const cat = await this.repo.findById(tenantId, id);
    if (!cat) {
      throw new AppError("Labour category not found", 404, "CATEGORY_NOT_FOUND");
    }

    if (data.name && data.name.trim().toLowerCase() !== cat.name.toLowerCase()) {
      const existing = await this.repo.findByName(tenantId, data.name);
      if (existing && existing.id !== id) {
        throw new AppError(`Labour category with name "${data.name.trim()}" already exists`, 409, "CATEGORY_ALREADY_EXISTS");
      }
    }

    return this.repo.update(tenantId, id, data);
  }

  async updateStatus(tenantId: string, id: string, status: EntityStatus) {
    const cat = await this.repo.findById(tenantId, id);
    if (!cat) {
      throw new AppError("Labour category not found", 404, "CATEGORY_NOT_FOUND");
    }
    return this.repo.updateStatus(tenantId, id, status);
  }
}
