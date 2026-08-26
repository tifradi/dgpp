import crypto from 'node:crypto'

/**
 * In-memory data store so this template is runnable without a database.
 * Resets on every server restart. Swap for real persistence (Postgres,
 * etc.) when wiring this up for production - the shape of each record is
 * what matters, not the array-backed storage.
 */

export type RegistrationStage =
  | 'received'
  | 'verification'
  | 'processing_payment'
  | 'payment_completed'

export const STAGE_ORDER: RegistrationStage[] = [
  'received',
  'verification',
  'processing_payment',
  'payment_completed',
]

export interface Registration {
  id: string
  clientName: string
  clientContact: string
  refineryName: string
  goldWeightGrams: number
  assayPurityPercent: number
  assayNotes: string
  decision: 'agree'
  signedFormFileName: string | null
  stage: RegistrationStage
  paymentAmount: number | null
  locked: true
  submittedAt: string
}

export function nextId(): string {
  return crypto.randomUUID()
}

export const registrations: Registration[] = []
