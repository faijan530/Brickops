import { z } from "zod";

const uuidSchema = z.string().uuid("Invalid UUID format");

export const createLabourSchema = z.object({
  body: z.object({
    plantId: uuidSchema,
    name: z.string().min(1, "Name is required").max(100),
    mobile: z.string().max(20).optional().nullable(),
    defaultCategoryId: uuidSchema.optional().nullable(),
    defaultDailyRate: z.number().min(0, "Default daily rate must be >= 0").optional().nullable(),
    openingBalance: z.number().min(0, "Opening balance must be >= 0").default(0),
    joiningDate: z.string().optional().nullable(),
    address: z.string().max(255).optional().nullable(),
    remarks: z.string().max(500).optional().nullable()
  })
});

export const updateLabourSchema = z.object({
  params: z.object({
    id: uuidSchema
  }),
  body: z.object({
    name: z.string().min(1, "Name is required").max(100).optional(),
    mobile: z.string().max(20).optional().nullable(),
    defaultCategoryId: uuidSchema.optional().nullable(),
    defaultDailyRate: z.number().min(0, "Default daily rate must be >= 0").optional().nullable(),
    joiningDate: z.string().optional().nullable(),
    address: z.string().max(255).optional().nullable(),
    remarks: z.string().max(500).optional().nullable(),
    status: z.enum(["ACTIVE", "INACTIVE"]).optional()
  })
});

export const listLabourSchema = z.object({
  query: z.object({
    page: z.string().optional().transform((v) => (v ? parseInt(v, 10) : 1)),
    pageSize: z.string().optional().transform((v) => (v ? parseInt(v, 10) : 50)),
    plantId: uuidSchema.optional(),
    status: z.enum(["ACTIVE", "INACTIVE", "ALL"]).optional(),
    search: z.string().optional()
  })
});

export const createWorkEntrySchema = z.object({
  body: z.object({
    plantId: uuidSchema,
    labourId: uuidSchema,
    productionId: uuidSchema.optional(),
    workDate: z.string().min(1, "Work date is required"),
    categoryId: uuidSchema,
    entryMode: z.enum(["DAY_WISE", "CUSTOM_WORK"]).optional().default("DAY_WISE"),
    workType: z.enum(["FULL_DAY", "HALF_DAY", "QUARTER_DAY", "CUSTOM"]).optional().default("FULL_DAY"),
    rate: z.number().min(0, "Rate must be >= 0").optional().default(0),
    calculatedAmount: z.number().min(0, "Calculated amount must be >= 0").optional().default(0),
    finalAmount: z.number().min(0, "Final amount must be >= 0"),
    remarks: z.string().max(500).optional().nullable(),
    idempotencyKey: z.string().max(100).optional().nullable()
  })
});

export const bulkWorkEntryItemSchema = z.object({
  labourId: uuidSchema,
  entryMode: z.enum(["DAY_WISE", "CUSTOM_WORK"]).optional().default("DAY_WISE"),
  workType: z.enum(["FULL_DAY", "HALF_DAY", "QUARTER_DAY", "CUSTOM"]).optional().default("FULL_DAY"),
  rate: z.number().min(0, "Rate must be >= 0").optional().default(0),
  calculatedAmount: z.number().min(0, "Calculated amount must be >= 0").optional().default(0),
  finalAmount: z.number().min(0, "Final amount must be >= 0"),
  remarks: z.string().max(500).optional().nullable()
});

export const bulkWorkEntrySchema = z.object({
  body: z.object({
    plantId: uuidSchema,
    workDate: z.string().min(1, "Work date is required"),
    categoryId: uuidSchema,
    entries: z.array(bulkWorkEntryItemSchema).min(1, "At least one labour entry is required"),
    idempotencyKey: z.string().max(100).optional().nullable()
  })
});

export const listWorkEntriesSchema = z.object({
  query: z.object({
    page: z.string().optional().transform((v) => (v ? parseInt(v, 10) : 1)),
    pageSize: z.string().optional().transform((v) => (v ? parseInt(v, 10) : 50)),
    plantId: uuidSchema.optional(),
    labourId: uuidSchema.optional(),
    productionId: uuidSchema.optional(),
    categoryId: uuidSchema.optional(),
    entryMode: z.enum(["DAY_WISE", "CUSTOM_WORK"]).optional(),
    fromDate: z.string().optional(),
    toDate: z.string().optional()
  })
});

export const reverseWorkEntrySchema = z.object({
  params: z.object({
    id: uuidSchema
  }),
  body: z.object({
    reason: z.string().min(1, "Reversal reason is required").max(255)
  })
});

export const createLabourPaymentSchema = z.object({
  body: z.object({
    plantId: uuidSchema,
    labourId: uuidSchema,
    paymentDate: z.string().min(1, "Payment date is required"),
    amount: z.number().gt(0, "Payment amount must be greater than 0"),
    paymentMethod: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE"]),
    cashierId: uuidSchema.optional().nullable(),
    remarks: z.string().max(500).optional().nullable(),
    idempotencyKey: z.string().max(100).optional().nullable()
  })
});

export const listLabourPaymentsSchema = z.object({
  query: z.object({
    page: z.string().optional().transform((v) => (v ? parseInt(v, 10) : 1)),
    pageSize: z.string().optional().transform((v) => (v ? parseInt(v, 10) : 50)),
    plantId: uuidSchema.optional(),
    labourId: uuidSchema.optional(),
    paymentMethod: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE"]).optional(),
    cashierId: uuidSchema.optional(),
    fromDate: z.string().optional(),
    toDate: z.string().optional()
  })
});

export const reverseLabourPaymentSchema = z.object({
  params: z.object({
    id: uuidSchema
  }),
  body: z.object({
    reason: z.string().min(1, "Reversal reason is required").max(255)
  })
});

export const listLedgerSchema = z.object({
  params: z.object({
    id: uuidSchema
  }),
  query: z.object({
    page: z.string().optional().transform((v) => (v ? parseInt(v, 10) : 1)),
    pageSize: z.string().optional().transform((v) => (v ? parseInt(v, 10) : 50)),
    fromDate: z.string().optional(),
    toDate: z.string().optional(),
    entryType: z.string().optional()
  })
});

export const overviewSchema = z.object({
  query: z.object({
    plantId: uuidSchema.optional()
  })
});

export const reportQuerySchema = z.object({
  query: z.object({
    plantId: uuidSchema.optional(),
    fromDate: z.string().optional(),
    toDate: z.string().optional(),
    labourId: uuidSchema.optional(),
    categoryId: uuidSchema.optional(),
    paymentMethod: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE"]).optional(),
    cashierId: uuidSchema.optional(),
    page: z.string().optional().transform((v) => (v ? parseInt(v, 10) : 1)),
    pageSize: z.string().optional().transform((v) => (v ? parseInt(v, 10) : 50))
  })
});
