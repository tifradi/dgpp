import fs from 'node:fs'
import path from 'node:path'
import { Router } from 'express'
import multer from 'multer'
import { nextId, registrations, STAGE_ORDER, type Registration } from '../lib/db.js'

const uploadsDir = path.join(process.cwd(), 'uploads')
fs.mkdirSync(uploadsDir, { recursive: true })
const upload = multer({ dest: uploadsDir, limits: { fileSize: 10 * 1024 * 1024 } })

// Demo-only stand-in for a real gold price feed - TZS per gram at 100% purity.
const DEMO_GOLD_PRICE_PER_GRAM_TZS = 195_000

const router = Router()

router.get('/', (_req, res) => {
  res.json([...registrations].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)))
})

router.get('/:id', (req, res) => {
  const record = registrations.find((r) => r.id === req.params.id)
  if (!record) {
    res.status(404).json({ message: 'Registration not found' })
    return
  }
  res.json(record)
})

router.post('/', upload.single('signedForm'), (req, res) => {
  const {
    clientName,
    clientContact,
    refineryName,
    goldWeightGrams,
    assayPurityPercent,
    assayNotes,
    decision,
  } = req.body ?? {}

  if (
    typeof clientName !== 'string' || !clientName.trim() ||
    typeof clientContact !== 'string' || !clientContact.trim() ||
    typeof refineryName !== 'string' || !refineryName.trim() ||
    !goldWeightGrams || Number.isNaN(Number(goldWeightGrams)) ||
    !assayPurityPercent || Number.isNaN(Number(assayPurityPercent))
  ) {
    res.status(400).json({ message: 'Missing or invalid required fields' })
    return
  }

  if (decision !== 'agree') {
    res.status(400).json({
      message:
        'A submission can only be recorded once the client agrees with the assay results.',
    })
    return
  }

  if (!req.file) {
    res.status(400).json({ message: 'The signed results form must be attached' })
    return
  }

  const record: Registration = {
    id: nextId(),
    clientName: clientName.trim(),
    clientContact: clientContact.trim(),
    refineryName: refineryName.trim(),
    goldWeightGrams: Number(goldWeightGrams),
    assayPurityPercent: Number(assayPurityPercent),
    assayNotes: typeof assayNotes === 'string' ? assayNotes.trim() : '',
    decision: 'agree',
    signedFormFileName: req.file.originalname,
    stage: 'received',
    paymentAmount: null,
    locked: true,
    submittedAt: new Date().toISOString(),
  }
  registrations.push(record)
  res.status(201).json(record)
})

/**
 * Demo-only: in production the stage advances when Bank of Tanzania staff
 * verify the results and when the payments system confirms a transfer -
 * not from a button the client can click. Kept here so the tracker UI is
 * demonstrable without those integrations wired up.
 */
router.post('/:id/advance-stage', (req, res) => {
  const record = registrations.find((r) => r.id === req.params.id)
  if (!record) {
    res.status(404).json({ message: 'Registration not found' })
    return
  }

  const currentIndex = STAGE_ORDER.indexOf(record.stage)
  if (currentIndex === STAGE_ORDER.length - 1) {
    res.status(400).json({ message: 'This record is already at its final stage' })
    return
  }

  record.stage = STAGE_ORDER[currentIndex + 1]
  if (record.stage === 'payment_completed') {
    record.paymentAmount = Math.round(
      record.goldWeightGrams * (record.assayPurityPercent / 100) * DEMO_GOLD_PRICE_PER_GRAM_TZS,
    )
  }
  res.json(record)
})

export default router
