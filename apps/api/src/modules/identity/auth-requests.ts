import { z } from 'zod';

/** Validators for the unapproved draft login/refresh/logout wire contracts. */
export const loginRequestSchema = z.strictObject({
  email: z.email().max(320),
  password: z.string().min(12).max(1024),
  mfaCode: z.string().min(6).max(12).optional(),
});

export const refreshRequestSchema = z.strictObject({
  refreshToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});

export const logoutRequestSchema = z.strictObject({
  refreshToken: z
    .string()
    .regex(/^[A-Za-z0-9_-]{43}$/)
    .optional(),
});

export const idempotencyKeySchema = z.string().min(16).max(128);
