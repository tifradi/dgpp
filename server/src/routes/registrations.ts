import fs from 'node:fs'
import path from 'node:path'
import { Router } from 'express'
import multer from 'multer'
import { nextId, STAGE_ORDER } from '../lib/db.js'
import { db } from '../lib/knex.js'

export const uploadsDir = path.join(process.cwd(), 'uploads')
fs.mkdirSync(uploadsDir, { recursive: true })
const upload = multer({ dest: uploadsDir, limits: { fileSize: 10 * 1024 * 1024 } })

// Demo-only stand-in for a real gold price feed - TZS per gram at 100% purity.
const DEMO_GOLD_PRICE_PER_GRAM_TZS = 195_000

export interface RegistrationRow {
  id: string
  source_ref: string | null
  client_name: string
  client_contact: string
  refinery_name: string
  gold_weight_grams: number
  assay_purity_percent: number
  assay_notes: string | null
  decision: string
  signed_form_file_name: string | null
  signed_form_stored_name: string | null
  stage: string
  payment_amount: number | null
  submitted_at: Date
}

export function toRegistration(row: RegistrationRow) {
  return {
    id: row.id,
    sourceRef: row.source_ref,
    clientName: row.client_name,
    clientContact: row.client_contact,
    refineryName: row.refinery_name,
    goldWeightGrams: Number(row.gold_weight_grams),
    assayPurityPercent: Number(row.assay_purity_percent),
    assayNotes: row.assay_notes ?? '',
    decision: row.decision,
    signedFormFileName: row.signed_form_file_name,
    stage: row.stage,
    paymentAmount: row.payment_amount === null ? null : Number(row.payment_amount),
    locked: true as const,
    submittedAt: row.submitted_at,
  }
}

const router = Router()

router.get('/', async (_req, res) => {
  const rows = await db<RegistrationRow>('registrations').orderBy('submitted_at', 'desc')
  res.json(rows.map(toRegistration))
})

router.get('/:id', async (req, res) => {
  const row = await db<RegistrationRow>('registrations').where('id', req.params.id).first()
  if (!row) {
    res.status(404).json({ message: 'Registration not found' })
    return
  }
  res.json(toRegistration(row))
})

router.post('/', upload.single('signedForm'), async (req, res) => {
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

  const row: RegistrationRow = {
    id: nextId(),
    source_ref: null,
    client_name: clientName.trim(),
    client_contact: clientContact.trim(),
    refinery_name: refineryName.trim(),
    gold_weight_grams: Number(goldWeightGrams),
    assay_purity_percent: Number(assayPurityPercent),
    assay_notes: typeof assayNotes === 'string' ? assayNotes.trim() : null,
    decision: 'agree',
    signed_form_file_name: req.file.originalname,
    signed_form_stored_name: req.file.filename,
    stage: 'received',
    payment_amount: null,
    submitted_at: new Date(),
  }
  await db('registrations').insert(row)
  res.status(201).json(toRegistration(row))
})

/**
 * Demo-only: in production the stage advances when Bank of Tanzania staff
 * verify the results and when the payments system confirms a transfer -
 * not from a button the client can click. Kept here so the tracker UI is
 * demonstrable without those integrations wired up.
 */
router.post('/:id/advance-stage', async (req, res) => {
  const row = await db<RegistrationRow>('registrations').where('id', req.params.id).first()
  if (!row) {
    res.status(404).json({ message: 'Registration not found' })
    return
  }

  const currentIndex = STAGE_ORDER.indexOf(row.stage as (typeof STAGE_ORDER)[number])
  if (currentIndex === STAGE_ORDER.length - 1) {
    res.status(400).json({ message: 'This record is already at its final stage' })
    return
  }

  const nextStage = STAGE_ORDER[currentIndex + 1]
  const paymentAmount =
    nextStage === 'payment_completed'
      ? Math.round(
          Number(row.gold_weight_grams) * (Number(row.assay_purity_percent) / 100) *
            DEMO_GOLD_PRICE_PER_GRAM_TZS,
        )
      : row.payment_amount

  await db('registrations').where('id', row.id).update({ stage: nextStage, payment_amount: paymentAmount })
  res.json(toRegistration({ ...row, stage: nextStage, payment_amount: paymentAmount }))
})

export default router
