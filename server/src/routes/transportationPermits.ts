import { Router } from 'express'
import { nextId } from '../lib/db.js'
import { db } from '../lib/knex.js'
import { hasGlobalAccess } from '../lib/scope.js'

const router = Router()

interface PermitRow {
  id: string
  permit_no: string
  seller_id: string
  seller_name: string
  holder_name: string
  mineral_type_id: string
  mineral_type_name: string
  net_weight_kg: string
  gross_weight_kg: string | null
  produced_at_id: string | null
  produced_at_code: string | null
  region_id: string | null
  region_name: string | null
  district_id: string | null
  district_name: string | null
  mineral_market_id: string | null
  mineral_market_name: string | null
  total_value_tzs: string | null
  royalty_paid_tzs: string | null
  destination_type: 'refinery' | 'seller'
  refinery_id: string | null
  refinery_name: string | null
  destination_seller_id: string | null
  destination_seller_name: string | null
  route: string | null
  validity_days: number | null
  issued_date: string | null
  authorized_officer_name: string | null
  holder_license_no: string | null
  holder_address: string | null
  package_count: number | null
  processing_weight_before_kg: string | null
  processing_weight_after_kg: string | null
  purchase_period_from: string | null
  purchase_period_to: string | null
  hiv_levy_tzs: string | null
  cif_paid_tzs: string | null
  receipt_no: string | null
  mc_seals_no: string | null
  status: string
  created_at: Date
}

function permitsQuery() {
  return db<PermitRow>('transportation_permits as p')
    .join('sellers as s', 'p.seller_id', 's.id')
    .join('mineral_types as mt', 'p.mineral_type_id', 'mt.id')
    .leftJoin('mineral_markets as mm', 'p.mineral_market_id', 'mm.id')
    .leftJoin('mining_licenses as ml', 'p.produced_at_id', 'ml.id')
    .leftJoin('refineries as r', 'p.refinery_id', 'r.id')
    .leftJoin('sellers as ds', 'p.destination_seller_id', 'ds.id')
    .leftJoin('regions as reg', 'p.region_id', 'reg.id')
    .leftJoin('districts as d', 'p.district_id', 'd.id')
    .select(
      'p.*',
      's.name as seller_name',
      'mt.name as mineral_type_name',
      'mm.name as mineral_market_name',
      'ml.code as produced_at_code',
      'r.name as refinery_name',
      'ds.name as destination_seller_name',
      'reg.name as region_name',
      'd.name as district_name',
    )
}

function toPermit(row: PermitRow) {
  return {
    id: row.id,
    permitNo: row.permit_no,
    sellerId: row.seller_id,
    sellerName: row.seller_name,
    holderName: row.holder_name,
    mineralTypeId: row.mineral_type_id,
    mineralTypeName: row.mineral_type_name,
    netWeightKg: Number(row.net_weight_kg),
    grossWeightKg: row.gross_weight_kg === null ? null : Number(row.gross_weight_kg),
    producedAtId: row.produced_at_id,
    producedAtCode: row.produced_at_code,
    regionId: row.region_id,
    regionName: row.region_name,
    districtId: row.district_id,
    districtName: row.district_name,
    mineralMarketId: row.mineral_market_id,
    mineralMarketName: row.mineral_market_name,
    totalValueTzs: row.total_value_tzs === null ? null : Number(row.total_value_tzs),
    royaltyPaidTzs: row.royalty_paid_tzs === null ? null : Number(row.royalty_paid_tzs),
    destinationType: row.destination_type,
    refineryId: row.refinery_id,
    refineryName: row.refinery_name,
    destinationSellerId: row.destination_seller_id,
    destinationSellerName: row.destination_seller_name,
    destinationName: row.destination_type === 'refinery' ? row.refinery_name : row.destination_seller_name,
    route: row.route,
    validityDays: row.validity_days,
    issuedDate: row.issued_date,
    authorizedOfficerName: row.authorized_officer_name,
    holderLicenseNo: row.holder_license_no,
    holderAddress: row.holder_address,
    packageCount: row.package_count,
    processingWeightBeforeKg: row.processing_weight_before_kg === null ? null : Number(row.processing_weight_before_kg),
    processingWeightAfterKg: row.processing_weight_after_kg === null ? null : Number(row.processing_weight_after_kg),
    purchasePeriodFrom: row.purchase_period_from,
    purchasePeriodTo: row.purchase_period_to,
    hivLevyTzs: row.hiv_levy_tzs === null ? null : Number(row.hiv_levy_tzs),
    cifPaidTzs: row.cif_paid_tzs === null ? null : Number(row.cif_paid_tzs),
    receiptNo: row.receipt_no,
    mcSealsNo: row.mc_seals_no,
    status: row.status,
    createdAt: row.created_at,
  }
}

router.get('/', async (req, res) => {
  let query = permitsQuery()
  if (req.query.status === 'in_transit' || req.query.status === 'received') {
    query = query.where('p.status', req.query.status)
  }
  if (typeof req.query.sellerId === 'string' && req.query.sellerId) {
    query = query.where('p.seller_id', req.query.sellerId)
  }
  if (typeof req.query.destinationRefineryId === 'string' && req.query.destinationRefineryId) {
    query = query.where('p.refinery_id', req.query.destinationRefineryId)
  }
  if (typeof req.query.destinationSellerId === 'string' && req.query.destinationSellerId) {
    query = query.where('p.destination_seller_id', req.query.destinationSellerId)
  }
  if (!hasGlobalAccess(req.user) && (req.user?.roles ?? []).includes('Market Registrar')) {
    query = query.where('p.mineral_market_id', req.user!.mineralMarketId)
  }
  const permits = await query.orderBy('p.created_at', 'desc')
  res.json(permits.map(toPermit))
})

router.post('/', async (req, res) => {
  if (!(req.user?.roles ?? []).includes('Market Registrar')) {
    res.status(403).json({ message: 'Only Market Registrar staff can register gold and grant a permit' })
    return
  }
  if (!req.user?.mineralMarketId) {
    res.status(400).json({ message: 'Your account has no mineral market assigned - contact an administrator' })
    return
  }

  const {
    permitNo,
    sellerId,
    mineralTypeId,
    netWeightKg,
    grossWeightKg,
    producedAtId,
    regionId,
    districtId,
    totalValueTzs,
    royaltyPaidTzs,
    destinationType,
    refineryId,
    destinationSellerId,
    route,
    validityDays,
    issuedDate,
    authorizedOfficerName,
    packageCount,
    processingWeightBeforeKg,
    processingWeightAfterKg,
    purchasePeriodFrom,
    purchasePeriodTo,
    hivLevyTzs,
    cifPaidTzs,
    receiptNo,
    mcSealsNo,
  } = req.body ?? {}

  if (typeof permitNo !== 'string' || !permitNo.trim()) {
    res.status(400).json({ message: 'Permit number is required' })
    return
  }
  if (typeof sellerId !== 'string' || !sellerId.trim()) {
    res.status(400).json({ message: 'Seller (registering this gold) is required' })
    return
  }
  const netWeight = Number(netWeightKg)
  if (!Number.isFinite(netWeight) || netWeight <= 0) {
    res.status(400).json({ message: 'Net weight (kg) must be a positive number' })
    return
  }
  if (typeof mineralTypeId !== 'string' || !mineralTypeId.trim()) {
    res.status(400).json({ message: 'Mineral type is required' })
    return
  }

  if (destinationType !== 'refinery' && destinationType !== 'seller') {
    res.status(400).json({ message: 'Destination type must be "refinery" or "seller"' })
    return
  }
  const hasRefineryDestination = typeof refineryId === 'string' && refineryId.trim().length > 0
  const hasSellerDestination = typeof destinationSellerId === 'string' && destinationSellerId.trim().length > 0
  if (destinationType === 'refinery' && !hasRefineryDestination) {
    res.status(400).json({ message: 'Destination refinery is required' })
    return
  }
  if (destinationType === 'seller' && !hasSellerDestination) {
    res.status(400).json({ message: 'Destination seller is required' })
    return
  }
  if (destinationType === 'seller' && destinationSellerId === sellerId) {
    res.status(400).json({ message: 'Destination seller cannot be the same as the registering seller' })
    return
  }

  const seller = await db('sellers').where({ id: sellerId }).first()
  if (!seller) {
    res.status(400).json({ message: 'Selected seller does not exist' })
    return
  }
  if (hasRefineryDestination) {
    const refinery = await db('refineries').where({ id: refineryId }).first()
    if (!refinery) {
      res.status(400).json({ message: 'Selected refinery does not exist' })
      return
    }
  }
  if (hasSellerDestination) {
    const destSeller = await db('sellers').where({ id: destinationSellerId }).first()
    if (!destSeller) {
      res.status(400).json({ message: 'Selected destination seller does not exist' })
      return
    }
  }

  const mineralType = await db('mineral_types').where({ id: mineralTypeId }).first()
  if (!mineralType) {
    res.status(400).json({ message: 'Selected mineral type does not exist' })
    return
  }
  const hasProducedAt = typeof producedAtId === 'string' && producedAtId.trim().length > 0
  if (hasProducedAt) {
    const license = await db('mining_licenses').where({ id: producedAtId }).first()
    if (!license) {
      res.status(400).json({ message: 'Selected mining license does not exist' })
      return
    }
  }

  const hasRegion = typeof regionId === 'string' && regionId.trim().length > 0
  const hasDistrict = typeof districtId === 'string' && districtId.trim().length > 0
  if (hasDistrict) {
    const district = await db('districts').where({ id: districtId }).first()
    if (!district) {
      res.status(400).json({ message: 'Selected district does not exist' })
      return
    }
    if (!hasRegion || district.region_id !== regionId) {
      res.status(400).json({ message: 'Selected district does not belong to the selected region' })
      return
    }
  }

  const existing = await db('transportation_permits')
    .whereRaw('LOWER(permit_no) = ?', [permitNo.trim().toLowerCase()])
    .first()
  if (existing) {
    res.status(409).json({ message: 'A permit with this number already exists' })
    return
  }

  const grossWeight = grossWeightKg === undefined || grossWeightKg === null || grossWeightKg === '' ? null : Number(grossWeightKg)
  const totalValue = totalValueTzs === undefined || totalValueTzs === null || totalValueTzs === '' ? null : Number(totalValueTzs)
  const royalty = royaltyPaidTzs === undefined || royaltyPaidTzs === null || royaltyPaidTzs === '' ? null : Number(royaltyPaidTzs)
  const validity = validityDays === undefined || validityDays === null || validityDays === '' ? null : Number(validityDays)
  const packages = packageCount === undefined || packageCount === null || packageCount === '' ? null : Number(packageCount)
  const processingBefore =
    processingWeightBeforeKg === undefined || processingWeightBeforeKg === null || processingWeightBeforeKg === ''
      ? null
      : Number(processingWeightBeforeKg)
  const processingAfter =
    processingWeightAfterKg === undefined || processingWeightAfterKg === null || processingWeightAfterKg === ''
      ? null
      : Number(processingWeightAfterKg)
  const hivLevy = hivLevyTzs === undefined || hivLevyTzs === null || hivLevyTzs === '' ? null : Number(hivLevyTzs)
  const cifPaid = cifPaidTzs === undefined || cifPaidTzs === null || cifPaidTzs === '' ? null : Number(cifPaidTzs)

  const permit = {
    id: nextId(),
    permit_no: permitNo.trim(),
    seller_id: sellerId,
    holder_name: seller.name,
    mineral_type_id: mineralTypeId,
    net_weight_kg: netWeight,
    gross_weight_kg: grossWeight,
    produced_at_id: hasProducedAt ? producedAtId : null,
    region_id: hasRegion ? regionId : null,
    district_id: hasDistrict ? districtId : null,
    mineral_market_id: req.user!.mineralMarketId,
    total_value_tzs: totalValue,
    royalty_paid_tzs: royalty,
    destination_type: destinationType,
    refinery_id: destinationType === 'refinery' ? refineryId : null,
    destination_seller_id: destinationType === 'seller' ? destinationSellerId : null,
    route: typeof route === 'string' && route.trim() ? route.trim() : null,
    validity_days: validity,
    issued_date: typeof issuedDate === 'string' && issuedDate.trim() ? issuedDate.trim() : null,
    authorized_officer_name:
      typeof authorizedOfficerName === 'string' && authorizedOfficerName.trim()
        ? authorizedOfficerName.trim()
        : null,
    holder_license_no: seller.mining_dealer_license_no,
    holder_address: seller.postal_address ?? seller.phone ?? null,
    package_count: packages,
    processing_weight_before_kg: processingBefore,
    processing_weight_after_kg: processingAfter,
    purchase_period_from:
      typeof purchasePeriodFrom === 'string' && purchasePeriodFrom.trim() ? purchasePeriodFrom.trim() : null,
    purchase_period_to: typeof purchasePeriodTo === 'string' && purchasePeriodTo.trim() ? purchasePeriodTo.trim() : null,
    hiv_levy_tzs: hivLevy,
    cif_paid_tzs: cifPaid,
    receipt_no: typeof receiptNo === 'string' && receiptNo.trim() ? receiptNo.trim() : null,
    mc_seals_no: typeof mcSealsNo === 'string' && mcSealsNo.trim() ? mcSealsNo.trim() : null,
    status: 'in_transit',
    created_at: new Date(),
  }
  await db('transportation_permits').insert(permit)

  const row = await permitsQuery().where('p.id', permit.id).first()
  res.status(201).json(toPermit(row as PermitRow))
})

/**
 * For a seller-to-seller movement: the destination seller confirms
 * custody directly, without the formal refinery batch/receipt/smelting
 * pipeline (only refineries assay gold - a receiving seller is just
 * taking custody before moving it on with a permit of their own).
 */
router.post('/:id/receive', async (req, res) => {
  const permit = await db('transportation_permits').where({ id: req.params.id }).first()
  if (!permit) {
    res.status(404).json({ message: 'Permit not found' })
    return
  }
  if (permit.destination_type !== 'seller') {
    res.status(400).json({ message: 'Only seller-to-seller permits are received this way; refinery destinations are received via Refinery Receiving' })
    return
  }
  if (permit.status !== 'in_transit') {
    res.status(400).json({ message: 'This permit has already been received' })
    return
  }

  await db('transportation_permits').where({ id: req.params.id }).update({ status: 'received' })

  const row = await permitsQuery().where('p.id', req.params.id).first()
  res.json(toPermit(row as PermitRow))
})

export default router
