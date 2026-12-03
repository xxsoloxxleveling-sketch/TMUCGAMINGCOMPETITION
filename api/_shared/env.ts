import type { Env } from '../../functions/_shared/backend.js'

export function vercelEnv(): Env {
  return {
    SUPABASE_URL: process.env.SUPABASE_URL ?? '',
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY ?? '',
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
    TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY ?? '',
    TURNSTILE_SITE_KEY: process.env.TURNSTILE_SITE_KEY ?? '',
    IDENTIFICATION_KEY: process.env.IDENTIFICATION_KEY ?? '',
    RATE_LIMIT_SECRET: process.env.RATE_LIMIT_SECRET ?? '',
    MAINTENANCE_SECRET: process.env.MAINTENANCE_SECRET,
  }
}

