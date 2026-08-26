import { Router } from 'express'
import { nextId } from '../lib/db.js'
import { db } from '../lib/knex.js'

const router = Router()

interface PermitRow {
  id: string
  permit_no: string
  seller_id: string
  seller_name: string
  holder_name: string
  mineral_type: string
  net_weight_kg: string
  gross_weight_kg: string | null
  produced_at: string | null
  region_id: string | null
  region_name: string | null
  district_id: string | null
  district_name: string | null
  mineral_market: string | null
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
  status: string
  created_at: Date
}

function permitsQuery() {
  return db<PermitRow>('transportation_permits as p')
    .join('sellers as s', 'p.seller_id', 's.id')
    .leftJoin('refineries as r', 'p.refinery_id', 'r.id')
    .leftJoin('sellers as ds', 'p.destination_seller_id', 'ds.id')
    .leftJoin('regions as reg', 'p.region_id', 'reg.id')
    .leftJoin('districts as d', 'p.district_id', 'd.id')
    .select(
      'p.*',
      's.name as seller_name',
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
    mineralType: row.mineral_type,
    netWeightKg: Number(row.net_weight_kg),
    grossWeightKg: row.gross_weight_kg === null ? null : Number(row.gross_weight_kg),
    producedAt: row.produced_at,
    regionId: row.region_id,
    regionName: row.region_name,
    districtId: row.district_id,
    districtName: row.district_name,
    mineralMarket: row.mineral_market,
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
  const permits = await query.orderBy('p.created_at', 'desc')
  res.json(permits.map(toPermit))
})

router.post('/', async (req, res) => {
  const {
    permitNo,
    sellerId,
    holderName,
    mineralType,
    netWeightKg,
    grossWeightKg,
    producedAt,
    regionId,
    districtId,
    mineralMarket,
    totalValueTzs,
    royaltyPaidTzs,
    destinationType,
    refineryId,
    destinationSellerId,
    route,
    validityDays,
    issuedDate,
    authorizedOfficerName,
  } = req.body ?? {}

  if (typeof permitNo !== 'string' || !permitNo.trim()) {
    res.status(400).json({ message: 'Permit number is required' })
    return
  }
  if (typeof sellerId !== 'string' || !sellerId.trim()) {
    res.status(400).json({ message: 'Seller (registering this gold) is required' })
    return
  }
  if (typeof holderName !== 'string' || !holderName.trim()) {
    res.status(400).json({ message: 'Permit holder name is required' })
    return
  }
  const netWeight = Number(netWeightKg)
  if (!Number.isFinite(netWeight) || netWeight <= 0) {
    res.status(400).json({ message: 'Net weight (kg) must be a positive number' })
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

  const permit = {
    id: nextId(),
    permit_no: permitNo.trim(),
    seller_id: sellerId,
    holder_name: holderName.trim(),
    mineral_type: typeof mineralType === 'string' && mineralType.trim() ? mineralType.trim() : 'Gold',
    net_weight_kg: netWeight,
    gross_weight_kg: grossWeight,
    produced_at: typeof producedAt === 'string' && producedAt.trim() ? producedAt.trim() : null,
    region_id: hasRegion ? regionId : null,
    district_id: hasDistrict ? districtId : null,
    mineral_market: typeof mineralMarket === 'string' && mineralMarket.trim() ? mineralMarket.trim() : null,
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
