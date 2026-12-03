import { onRequest } from '../functions/api/admin/[[path]].js'
import { vercelEnv } from './_shared/env.js'

function handle(request: Request) {
  const path = new URL(request.url).searchParams.get('path') ?? ''
  return onRequest({
    request,
    env: {
      ...vercelEnv(),
      SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY ?? '',
      SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY ?? '',
    },
    params: { path },
  })
}

export const GET = handle
export const POST = handle
export const PATCH = handle

