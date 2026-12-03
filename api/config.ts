import { waitUntil } from '@vercel/functions'
import { onRequestGet } from '../functions/api/config'
import { vercelEnv } from './_shared/env'

export function GET(request: Request) {
  return onRequestGet({ request, env: vercelEnv(), waitUntil })
}
