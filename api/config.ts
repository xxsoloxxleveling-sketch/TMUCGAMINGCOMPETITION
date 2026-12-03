import { waitUntil } from '@vercel/functions'
import { onRequestGet } from '../functions/api/config.js'
import { vercelEnv } from './_shared/env.js'

export function GET(request: Request) {
  return onRequestGet({ request, env: vercelEnv(), waitUntil })
}
