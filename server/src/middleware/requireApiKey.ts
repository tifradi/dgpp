import crypto from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'

function timingSafeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB)
}

/**
 * For server-to-server integrations, not human users - checks a shared
 * secret sent as `x-api-key` against an env var instead of the JWT flow
 * used for logged-in staff. Fails closed (503) if the env var was never
 * set, rather than falling back to a guessable default like JWT_SECRET does.
 */
export function requireApiKey(envVarName: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const expected = process.env[envVarName]
    if (!expected) {
      res.status(503).json({ message: 'This integration is not configured' })
      return
    }

    const provided = req.headers['x-api-key']
    if (typeof provided !== 'string' || !timingSafeEqual(provided, expected)) {
      res.status(401).json({ message: 'Invalid API key' })
      return
    }

    next()
  }
}
