import { waitUntil } from '@vercel/functions'
import { onRequestPost } from '../functions/api/maintenance.js'
import { vercelEnv } from './_shared/env.js'

export function POST(request: Request) {
  return onRequestPost({ request, env: vercelEnv(), waitUntil })
}
