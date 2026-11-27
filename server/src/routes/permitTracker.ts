import { Router, type NextFunction, type Request, type Response } from 'express'
import { db } from '../lib/knex.js'
import { sendSmsOtp } from '../lib/notify.js'
import { createOtpSessionStore, maskPhone } from '../lib/otp.js'
import { requireAuth } from '../middleware/requireAuth.js'
import { signSellerTrackToken, verifySellerTrackToken, type SellerTrackSession } from '../lib/sellerTrackAuth.js'
import { permitOutOfScope, permitsQuery, type PermitRow } from './transportationPermits.js'

declare global {
  namespace Express {
    interface Request {
      sellerSession?: SellerTrackSession
    }
  }
}

const router = Router()

export interface TrackerStage {
  key: string
  label: string
  status: 'completed' | 'current' | 'pending' | 'disputed'
  date: unknown
  detail: string | null
}

const AGREEMENT_STAGE_ORDER = ['received', 'verification', 'processing_payment', 'payment_completed'] as const
const AGREEMENT_STAGE_LABELS: Record<(typeof AGREEMENT_STAGE_ORDER)[number], string> = {
  received: 'Submitted - Received by Bank of Tanzania',
  verification: 'Verification',
  processing_payment: 'Processing Payment',
  payment_completed: 'Payment Completed',
}

/**
 * Builds the ordered timeline for a permit by walking the real pipeline it
 * already flows through - never a separate, hand-maintained tracker record.
 * A seller-to-seller permit never touches the refinery pipeline at all, so
 * it gets its own short 2-stage list instead.
 */
async function buildPermitTrackerStages(permit: PermitRow): Promise<TrackerStage[]> {
  if (permit.destination_type === 'seller') {
    const received = permit.status === 'received'
    return [
      {
        key: 'registered',
        label: 'Registered',
        status: 'completed',
        date: permit.created_at,
        detail: `Permit ${permit.permit_no} granted for ${permit.mineral_type_name}, ${permit.net_weight_kg} kg`,
      },
      {
        key: 'received_by_seller',
        label: `Received by ${permit.destination_seller_name}`,
        status: received ? 'completed' : 'pending',
        date: null,
        detail: null,
      },
    ]
  }

  const stages: TrackerStage[] = [
    {
      key: 'registered',
      label: 'Registered',
      status: 'completed',
      date: permit.created_at,
      detail: `Permit ${permit.permit_no} granted for ${permit.mineral_type_name}, ${permit.net_weight_kg} kg`,
    },
  ]

  const batchLink = await db('refinery_batch_permits').where({ permit_id: permit.id }).first()
  const batch = batchLink ? await db('refinery_batches').where({ id: batchLink.batch_id }).first() : null
  stages.push({
    key: 'received_at_refinery',
    label: 'Received at Refinery',
    status: batch ? 'completed' : 'pending',
    date: batch ? batch.created_at : null,
    detail: batch ? `Consolidated into batch ${batch.batch_ref} at ${permit.refinery_name}` : null,
  })

  const result = batch
    ? await db('refinery_results').where({ batch_id: batch.id }).orderBy('created_at', 'desc').first()
    : null
  stages.push({
    key: 'assay_result',
    label: 'Assay Result',
    status: !result ? 'pending' : result.decision === 'disputed' ? 'disputed' : 'completed',
    date: result ? result.result_date : null,
    detail: result
      ? `${result.decision === 'agreed' ? 'Agreed' : 'Disputed'} - ${Number(result.fine_weight_grams)}g fine weight at ${Number(result.purity_percent)}% purity`
      : null,
  })

  const agreement =
    result && result.decision === 'agreed'
      ? await db('gold_purchase_agreements').where({ result_id: result.id }).first()
      : null
  stages.push({
    key: 'agreement_created',
    label: 'Gold Purchase Agreement Created',
    status: agreement ? 'completed' : 'pending',
    date: agreement ? agreement.created_at : null,
    detail: agreement
      ? `Agreement ${agreement.agreement_no}`
      : result?.decision === 'disputed'
        ? 'Awaiting a new assay result after the dispute'
        : null,
  })

  const approvals = agreement ? await db('agreement_approvals').where({ agreement_id: agreement.id }) : []
  const approvalByStep = new Map(approvals.map((a) => [a.step as string, a]))
  const payment = agreement ? await db('agreement_payments').where({ agreement_id: agreement.id }).first() : null
  const currentIndex = agreement ? AGREEMENT_STAGE_ORDER.indexOf(agreement.stage) : -1

  for (const [index, stageKey] of AGREEMENT_STAGE_ORDER.entries()) {
    const status: TrackerStage['status'] =
      currentIndex < 0
        ? 'pending'
        : index < currentIndex || (index === currentIndex && stageKey === 'payment_completed')
          ? 'completed'
          : index === currentIndex
            ? 'current'
            : 'pending'

    let detail: string | null = null
    let date: unknown = null
    if (stageKey === 'verification') {
      const gfo = approvalByStep.get('gfo')
      if (gfo?.approved_at) {
        date = gfo.approved_at
        detail = `GFO approved ${new Date(gfo.approved_at).toISOString().slice(0, 10)}`
      }
    } else if (stageKey === 'processing_payment') {
      const finalApproval = approvalByStep.get('final')
      if (finalApproval?.approved_at) {
        date = finalApproval.approved_at
        detail = 'All approvals complete - awaiting payment'
      }
    } else if (stageKey === 'payment_completed' && payment) {
      date = payment.paid_date
      detail = `Paid TZS ${Number(payment.amount_tzs).toLocaleString()} on ${payment.paid_date}${payment.payment_reference ? ` (ref: ${payment.payment_reference})` : ''}`
    } else if (stageKey === 'received' && agreement) {
      date = agreement.created_at
    }

    stages.push({ key: stageKey, label: AGREEMENT_STAGE_LABELS[stageKey], status, date, detail })
  }

  return stages
}

function toTrackerResult(permit: PermitRow, stages: TrackerStage[]) {
  return {
    permitNo: permit.permit_no,
    sellerName: permit.seller_name,
    mineralTypeName: permit.mineral_type_name,
    netWeightKg: Number(permit.net_weight_kg),
    stages,
  }
}

/** Staff lookup - respects the exact same location scoping as everywhere else permits are read. */
router.get('/:permitNo', requireAuth, async (req, res) => {
  const permit = await permitsQuery().where('p.permit_no', req.params.permitNo).first()
  if (!permit || permitOutOfScope(req, permit)) {
    res.status(404).json({ message: 'Permit not found' })
    return
  }
  const stages = await buildPermitTrackerStages(permit)
  res.json(toTrackerResult(permit, stages))
})

const sellerOtpStore = createOtpSessionStore<{ sellerId: string; sellerName: string; licenseNo: string }>()

/**
 * Deliberately returns the same generic response whether the license number
 * doesn't exist or exists but has no phone on file - avoids letting a caller
 * discover which license numbers are registered in the system.
 */
router.post('/seller/login', async (req, res) => {
  const licenseNo = typeof req.body?.licenseNo === 'string' ? req.body.licenseNo.trim() : ''
  if (!licenseNo) {
    res.status(400).json({ message: 'License number is required' })
    return
  }

  const seller = await db('sellers')
    .whereRaw('LOWER(??) = ?', ['mining_dealer_license_no', licenseNo.toLowerCase()])
    .first()
  if (!seller || !seller.phone) {
    res.status(400).json({
      message: 'No seller found with that license number and a registered phone. Contact your bank officer.',
    })
    return
  }

  const { sessionId, code } = sellerOtpStore.create({
    sellerId: seller.id,
    sellerName: seller.name,
    licenseNo: seller.mining_dealer_license_no,
  })
  await sendSmsOtp(seller.phone, code)
  res.json({ sessionId, maskedPhone: maskPhone(seller.phone) })
})

router.post('/seller/verify', (req, res) => {
  const { sessionId, code } = req.body ?? {}
  if (typeof sessionId !== 'string' || typeof code !== 'string' || !sessionId || !code) {
    res.status(400).json({ message: 'sessionId and code are required' })
    return
  }

  const result = sellerOtpStore.verify(sessionId, code)
  if (!result.ok) {
    const messages: Record<typeof result.reason, string> = {
      not_found: 'Session not found or expired. Please start again.',
      expired: 'This code has expired. Please request a new one.',
      too_many_attempts: 'Too many incorrect attempts. Please start again.',
      invalid_code: 'Incorrect code. Please try again.',
    }
    res.status(401).json({ message: messages[result.reason] })
    return
  }

  const token = signSellerTrackToken(result.payload)
  res.json({ token, sellerName: result.payload.sellerName })
})

function requireSellerTrackAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization
  const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined
  const session = token ? verifySellerTrackToken(token) : null
  if (!session) {
    res.status(401).json({ message: 'Unauthorized' })
    return
  }
  req.sellerSession = session
  next()
}

router.get('/seller/permits', requireSellerTrackAuth, async (req, res) => {
  const permits = await permitsQuery()
    .where('p.seller_id', req.sellerSession!.sellerId)
    .orderBy('p.created_at', 'desc')
  res.json(
    permits.map((p) => ({
      permitNo: p.permit_no,
      mineralTypeName: p.mineral_type_name,
      netWeightKg: Number(p.net_weight_kg),
      status: p.status,
      destinationName: p.destination_type === 'refinery' ? p.refinery_name : p.destination_seller_name,
    })),
  )
})

/** A seller can only ever track their own gold - hard-scoped, never the shared permitOutOfScope. */
router.get('/seller/:permitNo', requireSellerTrackAuth, async (req, res) => {
  const permit = await permitsQuery().where('p.permit_no', req.params.permitNo).first()
  if (!permit || permit.seller_id !== req.sellerSession!.sellerId) {
    res.status(404).json({ message: 'Permit not found' })
    return
  }
  const stages = await buildPermitTrackerStages(permit)
  res.json(toTrackerResult(permit, stages))
})

export default router
