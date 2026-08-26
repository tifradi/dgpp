import type { NextFunction, Request, Response } from 'express'

/** Layer after requireAuth. 403s unless req.user has at least one of the given roles. */
export function requireRole(...allowed: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const roles = req.user?.roles ?? []
    if (!roles.some((r) => allowed.includes(r))) {
      res.status(403).json({ message: 'Forbidden' })
      return
    }
    next()
  }
}
