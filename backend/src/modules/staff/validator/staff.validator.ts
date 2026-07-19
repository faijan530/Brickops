import { z } from "zod";
import { EntityStatus } from "@prisma/client";

export const createStaffSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(1, "Full name is required"),
    mobile: z.string().trim().regex(/^[0-9]{10}$/, "Mobile must be a valid 10-digit number"),
    email: z.string().trim().email("Invalid email format").nullable().optional(),
    roleId: z.string().uuid("Invalid role ID"),
    plantIds: z.array(z.string().uuid("Invalid plant ID")).min(1, "At least one plant must be assigned"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    status: z.nativeEnum(EntityStatus).optional().default(EntityStatus.ACTIVE),
    createCashier: z.boolean().optional().default(false),
    cashierPlantId: z.string().uuid("Invalid cashier plant ID").optional(),
    openingBalance: z.union([z.number(), z.string()]).optional().default(0)
  }).refine(data => {
    if (data.createCashier && !data.cashierPlantId) return false;
    return true;
  }, {
    message: "cashierPlantId is required when createCashier is true",
    path: ["cashierPlantId"]
  }).refine(data => {
    if (data.createCashier && data.cashierPlantId && !data.plantIds.includes(data.cashierPlantId)) return false;
    return true;
  }, {
    message: "cashierPlantId must be one of the assigned plant IDs",
    path: ["cashierPlantId"]
  }),
  params: z.object({}),
  query: z.object({})
});

export const updateStaffSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(1, "Full name is required").optional(),
    mobile: z.string().trim().regex(/^[0-9]{10}$/, "Mobile must be a valid 10-digit number").optional(),
    email: z.string().trim().email("Invalid email format").nullable().optional(),
    roleId: z.string().uuid("Invalid role ID").optional(),
    plantIds: z.array(z.string().uuid("Invalid plant ID")).min(1, "At least one plant must be assigned").optional(),
    status: z.nativeEnum(EntityStatus).optional()
  }),
  params: z.object({
    id: z.string().uuid("Invalid staff ID")
  }),
  query: z.object({})
});

export const toggleStatusSchema = z.object({
  body: z.object({
    status: z.nativeEnum(EntityStatus)
  }),
  params: z.object({
    id: z.string().uuid("Invalid staff ID")
  }),
  query: z.object({})
});
