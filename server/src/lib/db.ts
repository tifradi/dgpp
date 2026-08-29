import crypto from 'node:crypto'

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

export function nextId(): string {
  return crypto.randomUUID()
}
