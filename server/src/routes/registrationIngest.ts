import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { Router } from 'express'
import { nextId } from '../lib/db.js'
import { db } from '../lib/knex.js'
import { toRegistration, uploadsDir, type RegistrationRow } from './registrations.js'

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024

const router = Router()

/**
 * Lets the external gold-registration system push a completed client
 * registration into this app instead of it being typed in by hand. Secured
 * by requireApiKey (mounted in index.ts) rather than the user JWT flow.
 */
router.post('/', async (req, res) => {
  const {
    sourceRef,
    clientName,
    clientContact,
    refineryName,
    goldWeightGrams,
    assayPurityPercent,
    assayNotes,
    decision,
    attachment,
  } = req.body ?? {}

  if (typeof sourceRef !== 'string' || !sourceRef.trim()) {
    res.status(400).json({ message: 'sourceRef is required' })
    return
  }

  if (
    typeof clientName !== 'string' || !clientName.trim() ||
    typeof clientContact !== 'string' || !clientContact.trim() ||
    typeof refineryName !== 'string' || !refineryName.trim() ||
    !goldWeightGrams || Number.isNaN(Number(goldWeightGrams)) || Number(goldWeightGrams) <= 0 ||
    !assayPurityPercent || Number.isNaN(Number(assayPurityPercent)) ||
    Number(assayPurityPercent) <= 0 || Number(assayPurityPercent) > 100
  ) {
    res.status(400).json({ message: 'Missing or invalid required fields' })
    return
  }

  if (decision !== 'agree') {
    res.status(422).json({
      message: 'Only registrations with an agreed assay result can be recorded',
    })
    return
  }

  const existing = await db<RegistrationRow>('registrations')
    .where('source_ref', sourceRef.trim())
    .first()
  if (existing) {
    res.status(200).json(toRegistration(existing))
    return
  }

  let signedFormFileName: string | null = null
  let signedFormStoredName: string | null = null
  if (attachment !== undefined && attachment !== null) {
    if (
      typeof attachment !== 'object' ||
      typeof attachment.fileName !== 'string' || !attachment.fileName.trim() ||
      typeof attachment.contentBase64 !== 'string' || !attachment.contentBase64
    ) {
      res.status(400).json({ message: 'attachment must include fileName and contentBase64' })
      return
    }

    const buffer = Buffer.from(attachment.contentBase64, 'base64')
    if (buffer.length === 0 || buffer.length > MAX_ATTACHMENT_BYTES) {
      res.status(400).json({ message: 'attachment must be between 1 byte and 10MB' })
      return
    }

    signedFormFileName = String(attachment.fileName).trim()
    signedFormStoredName = `${crypto.randomUUID()}${path.extname(signedFormFileName)}`
    fs.writeFileSync(path.join(uploadsDir, signedFormStoredName), buffer)
  }

  const row: RegistrationRow = {
    id: nextId(),
    source_ref: sourceRef.trim(),
    client_name: clientName.trim(),
    client_contact: clientContact.trim(),
    refinery_name: refineryName.trim(),
    gold_weight_grams: Number(goldWeightGrams),
    assay_purity_percent: Number(assayPurityPercent),
    assay_notes: typeof assayNotes === 'string' ? assayNotes.trim() : null,
    decision: 'agree',
    signed_form_file_name: signedFormFileName,
    signed_form_stored_name: signedFormStoredName,
    stage: 'received',
    payment_amount: null,
    submitted_at: new Date(),
  }

  try {
    await db('registrations').insert(row)
  } catch (err) {
    // Two concurrent pushes for the same sourceRef both passed the check above -
    // the unique constraint caught it, so treat this the same as the idempotent path.
    const raceWinner = await db<RegistrationRow>('registrations')
      .where('source_ref', sourceRef.trim())
      .first()
    if (raceWinner) {
      res.status(200).json(toRegistration(raceWinner))
      return
    }
    throw err
  }

  res.status(201).json(toRegistration(row))
})

export default router
