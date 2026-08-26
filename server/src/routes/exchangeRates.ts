import { Router } from 'express'

const router = Router()

router.get('/', (_req, res) => {
  res.json([
    { currency: 'USD', buying: '2,590.12', selling: '2,600.45' },
    { currency: 'EUR', buying: '2,810.34', selling: '2,822.90' },
    { currency: 'GBP', buying: '3,285.60', selling: '3,299.15' },
    { currency: 'KES', buying: '20.05', selling: '20.32' },
  ])
})

export default router
