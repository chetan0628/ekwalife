import { z } from 'zod';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    CORS_ORIGIN: z
      .string()
      .trim()
      .min(1)
      .refine((val) => val !== '*', { message: 'CORS_ORIGIN must not be "*"' })
      .pipe(z.string().url()),
    DATABASE_URL: z
      .string()
      .trim()
      .min(1)
      .pipe(z.string().url())
      .refine((val) => val.startsWith('postgres://') || val.startsWith('postgresql://'), {
        message: 'DATABASE_URL must be a postgres:// or postgresql:// URL',
      }),
    DEV_AUTH_STUB: z
      .enum(['true', 'false'])
      .default('false')
      .transform((val) => val === 'true'),
    AI_SERVICE_URL: z.string().trim().url().optional(),
  })
  .refine((data) => !(data.NODE_ENV === 'production' && data.DEV_AUTH_STUB), {
    path: ['DEV_AUTH_STUB'],
    message: 'DEV_AUTH_STUB cannot be enabled in production',
  });

export type AppConfig = Readonly<z.infer<typeof envSchema>>;

/**
 * Validates environment variables with Zod and returns a frozen, typed config object.
 * On failure, throws an Error listing ONLY the invalid variable names (never their values).
 */
export function parseConfig(env: NodeJS.ProcessEnv): AppConfig {
  const result = envSchema.safeParse(env);

  if (!result.success) {
    const invalidKeys = Array.from(
      new Set(result.error.issues.map((issue) => issue.path.join('.') || 'unknown')),
    );
    throw new Error(
      `Invalid or missing environment configuration for: ${invalidKeys.join(', ')}`,
    );
  }

  return Object.freeze(result.data);
}

/**
 * Loads and validates process.env at startup.
 * Fails fast with a non-zero exit code if required configuration is missing or invalid.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  try {
    return parseConfig(env);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid environment configuration';
    console.error(`[config] ${message}`);
    process.exit(1);
  }
}
