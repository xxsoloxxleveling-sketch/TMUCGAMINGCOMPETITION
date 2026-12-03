import { ipAddress, waitUntil } from '@vercel/functions'
import { onRequestPost } from '../functions/api/register.js'
import { vercelEnv } from './_shared/env.js'

export function POST(request: Request) {
  return onRequestPost({
    request,
    env: vercelEnv(),
    waitUntil,
    clientIp: ipAddress(request) ?? undefined,
  })
}
