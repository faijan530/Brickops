import { z } from "zod";

const emptyBody = z.object({}).strict();
const emptyParams = z.object({}).strict();
const emptyQuery = z.object({}).strict();

export const listNotificationsSchema = z.object({
  body: emptyBody,
  params: emptyParams,
  query: z.object({
    status: z.enum(["all", "unread"]).optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(50).optional()
  }).strict()
});

export const notificationIdSchema = z.object({
  body: emptyBody,
  params: z.object({ id: z.string().uuid() }).strict(),
  query: emptyQuery
});

export const emptyNotificationRequestSchema = z.object({
  body: emptyBody,
  params: emptyParams,
  query: emptyQuery
});

export const updateNotificationPreferenceSchema = z.object({
  body: z.object({
    inAppEnabled: z.boolean().optional(),
    pushEnabled: z.boolean().optional(),
    emailEnabled: z.boolean().optional(),
    smsEnabled: z.boolean().optional(),
    minimumPriority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).optional()
  }).strict(),
  params: z.object({
    category: z.enum(["OPERATIONS", "INVENTORY", "SALES", "FINANCE", "PEOPLE", "SYSTEM"])
  }).strict(),
  query: emptyQuery
});

export const registerNotificationDeviceSchema = z.object({
  body: z.object({
    platform: z.enum(["WEB", "ANDROID", "IOS"]),
    provider: z.enum(["EXPO", "FCM", "APNS", "WEB_PUSH"]),
    token: z.string().trim().min(1).max(4096)
  }).strict(),
  params: emptyParams,
  query: emptyQuery
});

export const disableNotificationDeviceSchema = z.object({
  body: z.object({
    token: z.string().trim().min(1).max(4096)
  }).strict(),
  params: emptyParams,
  query: emptyQuery
});
