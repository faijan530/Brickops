import { apiClient } from "@/services/api/client";
import { ApiResponse } from "@/types/api";
import { BrickSizeDto, CustomerDto, ExpenseCategoryDto, MaterialDto, MasterSyncSnapshot, MasterSyncVersion, UnitDto, VendorDto } from "./types";

export const listBricks = async () => (await apiClient.get<ApiResponse<BrickSizeDto[]>>("/bricks")).data.data;
export const createBrick = async (payload: { name: string; sizeLabel: string; description?: string }) => (await apiClient.post<ApiResponse<BrickSizeDto>>("/bricks", payload)).data.data;
export const updateBrick = async (id: string, payload: Partial<{ name: string; sizeLabel: string; description: string | null; status: "ACTIVE" | "INACTIVE" }>) => (await apiClient.patch<ApiResponse<unknown>>(`/bricks/${id}`, payload)).data.data;
export const deleteBrick = async (id: string) => (await apiClient.delete<ApiResponse<unknown>>(`/bricks/${id}`)).data.data;

export const listUnits = async () => (await apiClient.get<ApiResponse<UnitDto[]>>("/units")).data.data;
export const createUnit = async (payload: { name: string; code: string }) => (await apiClient.post<ApiResponse<UnitDto>>("/units", payload)).data.data;
export const updateUnit = async (id: string, payload: Partial<{ name: string; code: string; status: "ACTIVE" | "INACTIVE" }>) => (await apiClient.patch<ApiResponse<unknown>>(`/units/${id}`, payload)).data.data;
export const deleteUnit = async (id: string) => (await apiClient.delete<ApiResponse<unknown>>(`/units/${id}`)).data.data;

export const listMaterials = async () => (await apiClient.get<ApiResponse<MaterialDto[]>>("/materials")).data.data;
export const createMaterial = async (payload: { name: string; unitId: string; description?: string }) => (await apiClient.post<ApiResponse<MaterialDto>>("/materials", payload)).data.data;
export const updateMaterial = async (id: string, payload: Partial<{ name: string; unitId: string; description: string | null; status: "ACTIVE" | "INACTIVE" }>) => (await apiClient.patch<ApiResponse<unknown>>(`/materials/${id}`, payload)).data.data;
export const deleteMaterial = async (id: string) => (await apiClient.delete<ApiResponse<unknown>>(`/materials/${id}`)).data.data;

export const listExpenseCategories = async () => (await apiClient.get<ApiResponse<ExpenseCategoryDto[]>>("/expense-categories")).data.data;
export const createExpenseCategory = async (payload: { name: string; description?: string }) => (await apiClient.post<ApiResponse<ExpenseCategoryDto>>("/expense-categories", payload)).data.data;
export const updateExpenseCategory = async (id: string, payload: Partial<{ name: string; description: string | null; status: "ACTIVE" | "INACTIVE" }>) => (await apiClient.patch<ApiResponse<unknown>>(`/expense-categories/${id}`, payload)).data.data;
export const deleteExpenseCategory = async (id: string) => (await apiClient.delete<ApiResponse<unknown>>(`/expense-categories/${id}`)).data.data;

export const listCustomers = async (params?: { search?: string; status?: "ACTIVE" | "INACTIVE" | "ALL"; page?: number; pageSize?: number }) =>
  (await apiClient.get<ApiResponse<CustomerDto[]>>("/customers", { params })).data.data;
export const getCustomerById = async (id: string) => (await apiClient.get<ApiResponse<CustomerDto>>(`/customers/${id}`)).data.data;
export const createCustomer = async (payload: {
  name: string;
  mobile?: string;
  gstin?: string;
  address?: string;
  district?: string;
  state?: string;
  deliveryNotes?: string;
  transportNotes?: string;
  creditLimit?: number;
  notes?: string;
  idempotencyKey?: string;
  openingBalance?: {
    amount: number;
    balanceType: "CUSTOMER_OWES" | "ADVANCE";
    asOfDate?: string;
    remarks?: string;
  };
}) => (await apiClient.post<ApiResponse<CustomerDto>>("/customers", payload)).data.data;
export const updateCustomer = async (id: string, payload: Partial<{ name: string; mobile: string | null; gstin: string | null; address: string | null; district: string | null; state: string | null; deliveryNotes: string | null; transportNotes: string | null; creditLimit: number | null; notes: string | null; status: "ACTIVE" | "INACTIVE"; idempotencyKey?: string }>) => (await apiClient.patch<ApiResponse<unknown>>(`/customers/${id}`, payload)).data.data;
export const deleteCustomer = async (id: string) => (await apiClient.delete<ApiResponse<unknown>>(`/customers/${id}`)).data.data;

export const listVendors = async () => (await apiClient.get<ApiResponse<VendorDto[]>>("/vendors")).data.data;
export const createVendor = async (payload: { name: string; mobile?: string; gstin?: string; address?: string }) => (await apiClient.post<ApiResponse<VendorDto>>("/vendors", payload)).data.data;
export const updateVendor = async (id: string, payload: Partial<{ name: string; mobile: string | null; gstin: string | null; address: string | null; status: "ACTIVE" | "INACTIVE" }>) => (await apiClient.patch<ApiResponse<unknown>>(`/vendors/${id}`, payload)).data.data;
export const deleteVendor = async (id: string) => (await apiClient.delete<ApiResponse<unknown>>(`/vendors/${id}`)).data.data;

export const getMasterSyncSnapshot = async () => (await apiClient.get<ApiResponse<MasterSyncSnapshot>>("/master-sync")).data.data;
export const getMasterSyncVersion = async () => (await apiClient.get<ApiResponse<MasterSyncVersion>>("/master-sync/version")).data.data;
