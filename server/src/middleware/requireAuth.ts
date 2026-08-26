import type { NextFunction, Request, Response } from 'express'
import { verifyToken, type AuthUser } from '../lib/auth.js'

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization
  const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined

  const user = token ? verifyToken(token) : null
  if (!user) {
    res.status(401).json({ message: 'Unauthorized' })
    return
  }

  req.user = user
  next()
}
