import type { PaymentStage } from '../../lib/api'

export const STAGE_ORDER: PaymentStage[] = [
  'received',
  'verification',
  'processing_payment',
  'payment_completed',
]

export const STAGE_LABELS: Record<PaymentStage, string> = {
  received: 'Submitted - Received by Bank of Tanzania',
  verification: 'Verification',
  processing_payment: 'Processing Payment',
  payment_completed: 'Payment Completed',
}

export const STAGE_SHORT_LABELS: Record<PaymentStage, string> = {
  received: 'Received',
  verification: 'Verification',
  processing_payment: 'Processing Payment',
  payment_completed: 'Payment Completed',
}
