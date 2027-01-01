import { z } from 'zod';

export const registerSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(12).max(128),
});
export type RegisterInput = z.infer<typeof registerSchema>;

// 将来パスワードの条件を変えても、既存の利用者がログインできるよう下限は見ない
export const loginSchema = z.object({
  email: z.email().max(254),
  password: z.string().max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const refreshSchema = z.object({
  refreshToken: z.string().min(1).max(1024),
});
export type RefreshInput = z.infer<typeof refreshSchema>;
