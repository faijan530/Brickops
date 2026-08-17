import { z } from "zod";

const empty = z.object({});

export const platformAdminLoginSchema = z.object({
  body: z.object({ email: z.string().email().max(254), password: z.string().min(12).max(128) }),
  params: empty,
  query: empty
});

export const platformAdminMfaVerifySchema = z.object({
  body: z.object({ challengeToken: z.string().min(20), code: z.string().regex(/^\d{6}$/) }),
  params: empty,
  query: empty
});

export const platformAdminRefreshSchema = z.object({
  body: z.object({ refreshToken: z.string().min(20) }),
  params: empty,
  query: empty
});

export const platformAdminLogoutSchema = z.object({ body: empty, params: empty, query: empty });
