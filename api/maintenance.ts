import { waitUntil } from '@vercel/functions'
import { onRequestPost } from '../functions/api/maintenance'
import { vercelEnv } from './_shared/env'

export function POST(request: Request) {
  return onRequestPost({ request, env: vercelEnv(), waitUntil })
}
