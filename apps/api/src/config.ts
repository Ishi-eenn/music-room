import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().default(3000),
  DATABASE_URL: z.url(),
  JWT_SECRET: z.string().min(32),
});

/** 設定の不備は、リクエストを受ける前に起動時のエラーにする。値は表示しない。 */
export function loadConfig() {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const names = result.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`.envの設定が不足しているか不正です: ${names}`);
  }
  return result.data;
}
