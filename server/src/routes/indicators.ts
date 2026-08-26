import { Router } from 'express'

const router = Router()

router.get('/', (_req, res) => {
  res.json([
    { label: 'Inflation Rate', value: '3.2%', change: '-0.1% MoM', trend: 'down' },
    { label: 'Exchange Rate (USD/TZS)', value: '2,595.00', change: '+2.10 today', trend: 'up' },
    { label: 'Repo Rate', value: '6.00%', change: 'unchanged', trend: 'flat' },
    { label: 'Foreign Reserves', value: '$5.8B', change: '+1.4% QoQ', trend: 'up' },
  ])
})

export default router
