import { z } from "zod";

export const emailSchema = z.string().trim().email().max(200);
export const passwordSchema = z.string().min(10).max(200);

export const signupSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: emailSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(200),
});

export const emailOnlySchema = z.object({
  email: emailSchema,
});

export const resetSchema = z.object({
  email: emailSchema,
  token: z.string().min(10).max(200),
  password: passwordSchema,
});

export const tokenSchema = z.object({
  email: emailSchema,
  token: z.string().min(10).max(200),
});
