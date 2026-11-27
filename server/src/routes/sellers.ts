import { Router } from 'express'
import { nextId } from '../lib/db.js'
import { bulkInsert } from '../lib/bulkInsert.js'
import { db } from '../lib/knex.js'

const router = Router()

interface SellerRow {
  id: string
  name: string
  mining_dealer_license_no: string
  tin_vrn_no: string
  postal_address: string | null
  region_id: string | null
  region_name: string | null
  district_id: string | null
  district_name: string | null
  phone: string | null
  email: string | null
  seller_type: 'ASM' | 'LSM'
  status: string
  created_at: Date
  updated_at: Date
}

interface BankAccountRow {
  id: string
  seller_id: string
  bank_branch_id: string
  bank_name: string
  branch_name: string
  account_no: string
  account_holder_name: string
  is_primary: boolean | number
  created_at: Date
}

interface BankAccountInput {
  bankBranchId: string
  accountNo: string
  accountHolderName: string
  isPrimary?: boolean
}

interface SellerBody {
  name?: unknown
  miningDealerLicenseNo?: unknown
  tinVrnNo?: unknown
  postalAddress?: unknown
  regionId?: unknown
  districtId?: unknown
  phone?: unknown
  email?: unknown
  sellerType?: unknown
  bankAccounts?: unknown
}

export function sellersQuery() {
  return db<SellerRow>('sellers as s')
    .leftJoin('regions as r', 's.region_id', 'r.id')
    .leftJoin('districts as d', 's.district_id', 'd.id')
    .select(
      's.id',
      's.name',
      's.mining_dealer_license_no',
      's.tin_vrn_no',
      's.postal_address',
      's.region_id',
      's.district_id',
      's.phone',
      's.email',
      's.seller_type',
      's.status',
      's.created_at',
      's.updated_at',
      'r.name as region_name',
      'd.name as district_name',
    )
}

export function toSeller(row: SellerRow, bankAccounts: BankAccountRow[]) {
  return {
    id: row.id,
    name: row.name,
    miningDealerLicenseNo: row.mining_dealer_license_no,
    tinVrnNo: row.tin_vrn_no,
    postalAddress: row.postal_address,
    regionId: row.region_id,
    regionName: row.region_name,
    districtId: row.district_id,
    districtName: row.district_name,
    phone: row.phone,
    email: row.email,
    sellerType: row.seller_type,
    status: row.status,
    createdAt: row.created_at,
    bankAccounts: bankAccounts.map((a) => ({
      id: a.id,
      bankBranchId: a.bank_branch_id,
      bankName: a.bank_name,
      branchName: a.branch_name,
      accountNo: a.account_no,
      accountHolderName: a.account_holder_name,
      isPrimary: Boolean(a.is_primary),
    })),
  }
}

function bankAccountsQuery() {
  return db<BankAccountRow>('seller_bank_accounts as sba')
    .join('bank_branches as bb', 'sba.bank_branch_id', 'bb.id')
    .join('banks as b', 'bb.bank_id', 'b.id')
    .select(
      'sba.id',
      'sba.seller_id',
      'sba.bank_branch_id',
      'sba.account_no',
      'sba.account_holder_name',
      'sba.is_primary',
      'sba.created_at',
      'b.name as bank_name',
      'bb.name as branch_name',
    )
}

/** Shared validation for create/update. Returns an error message, or null if the body is valid. */
async function validateSellerBody(
  body: SellerBody,
): Promise<
  | { message: string }
  | { accountsInput: BankAccountInput[]; hasRegion: boolean; hasDistrict: boolean; sellerType: 'ASM' | 'LSM' }
> {
  const { name, miningDealerLicenseNo, tinVrnNo, regionId, districtId, sellerType, bankAccounts } = body

  if (typeof name !== 'string' || !name.trim()) {
    return { message: 'Seller name is required' }
  }
  if (typeof miningDealerLicenseNo !== 'string' || !miningDealerLicenseNo.trim()) {
    return { message: 'Mining/dealer license number is required' }
  }
  if (typeof tinVrnNo !== 'string' || !tinVrnNo.trim()) {
    return { message: 'TIN/VRN number is required' }
  }
  if (sellerType !== undefined && sellerType !== 'ASM' && sellerType !== 'LSM') {
    return { message: 'Seller type must be "ASM" or "LSM"' }
  }

  const hasRegion = typeof regionId === 'string' && regionId.trim().length > 0
  const hasDistrict = typeof districtId === 'string' && districtId.trim().length > 0

  if (hasRegion) {
    const region = await db('regions').where({ id: regionId }).first()
    if (!region) return { message: 'Selected region does not exist' }
  }
  if (hasDistrict) {
    const district = await db('districts').where({ id: districtId }).first()
    if (!district) return { message: 'Selected district does not exist' }
    if (!hasRegion || district.region_id !== regionId) {
      return { message: 'Selected district does not belong to the selected region' }
    }
  }

  const accountsInput: BankAccountInput[] = Array.isArray(bankAccounts) ? bankAccounts : []
  for (const account of accountsInput) {
    if (
      typeof account.bankBranchId !== 'string' ||
      !account.bankBranchId.trim() ||
      typeof account.accountNo !== 'string' ||
      !account.accountNo.trim() ||
      typeof account.accountHolderName !== 'string' ||
      !account.accountHolderName.trim()
    ) {
      return { message: 'Each bank account needs a bank branch, account number, and account holder name' }
    }
  }

  if (accountsInput.length > 0) {
    const branchIds = accountsInput.map((a) => a.bankBranchId)
    const validBranches = await db('bank_branches').whereIn('id', branchIds)
    if (validBranches.length !== new Set(branchIds).size) {
      return { message: 'One or more selected bank branches do not exist' }
    }
  }

  return { accountsInput, hasRegion, hasDistrict, sellerType: sellerType === 'LSM' ? 'LSM' : 'ASM' }
}

function isValidationError(
  result: Awaited<ReturnType<typeof validateSellerBody>>,
): result is { message: string } {
  return 'message' in result
}

router.get('/', async (_req, res) => {
  const sellers = await sellersQuery().orderBy('s.created_at', 'desc')
  const accounts = sellers.length
    ? await bankAccountsQuery().whereIn(
        'sba.seller_id',
        sellers.map((s) => s.id),
      )
    : []
  res.json(sellers.map((s) => toSeller(s, accounts.filter((a) => a.seller_id === s.id))))
})

router.get('/:id', async (req, res) => {
  const sellerRow = await sellersQuery().where('s.id', req.params.id).first()
  if (!sellerRow) {
    res.status(404).json({ message: 'Seller not found' })
    return
  }
  const accountRows = await bankAccountsQuery().where('sba.seller_id', req.params.id)
  res.json(toSeller(sellerRow, accountRows))
})

router.post('/', async (req, res) => {
  const body: SellerBody = req.body ?? {}
  const result = await validateSellerBody(body)
  if (isValidationError(result)) {
    res.status(400).json(result)
    return
  }
  const { accountsInput, hasRegion, hasDistrict, sellerType } = result

  const existing = await db<SellerRow>('sellers')
    .whereRaw('LOWER(??) = ?', ['mining_dealer_license_no', 
      (body.miningDealerLicenseNo as string).trim().toLowerCase(),
    ])
    .first()
  if (existing) {
    res.status(409).json({ message: 'A seller with this license number already exists' })
    return
  }

  const sellerId = nextId()
  const now = new Date()

  await db.transaction(async (trx) => {
    await trx('sellers').insert({
      id: sellerId,
      name: (body.name as string).trim(),
      mining_dealer_license_no: (body.miningDealerLicenseNo as string).trim(),
      tin_vrn_no: (body.tinVrnNo as string).trim(),
      postal_address: typeof body.postalAddress === 'string' ? body.postalAddress.trim() : null,
      region_id: hasRegion ? body.regionId : null,
      district_id: hasDistrict ? body.districtId : null,
      phone: typeof body.phone === 'string' ? body.phone.trim() : null,
      email: typeof body.email === 'string' ? body.email.trim() : null,
      seller_type: sellerType,
      status: 'active',
      created_at: now,
      updated_at: now,
    })

    if (accountsInput.length > 0) {
      const hasPrimary = accountsInput.some((a) => a.isPrimary)
      await bulkInsert(trx, 'seller_bank_accounts',
        accountsInput.map((a, i) => ({
          id: nextId(),
          seller_id: sellerId,
          bank_branch_id: a.bankBranchId,
          account_no: a.accountNo.trim(),
          account_holder_name: a.accountHolderName.trim(),
          is_primary: hasPrimary ? Boolean(a.isPrimary) : i === 0,
          created_at: now,
        })),
      )
    }
  })

  const sellerRow = await sellersQuery().where('s.id', sellerId).first()
  const accountRows = await bankAccountsQuery().where('sba.seller_id', sellerId)
  res.status(201).json(toSeller(sellerRow as SellerRow, accountRows))
})

router.put('/:id', async (req, res) => {
  const existingSeller = await db<SellerRow>('sellers').where({ id: req.params.id }).first()
  if (!existingSeller) {
    res.status(404).json({ message: 'Seller not found' })
    return
  }

  const body: SellerBody = req.body ?? {}
  const result = await validateSellerBody(body)
  if (isValidationError(result)) {
    res.status(400).json(result)
    return
  }
  const { accountsInput, hasRegion, hasDistrict, sellerType } = result

  const duplicate = await db<SellerRow>('sellers')
    .whereRaw('LOWER(??) = ?', ['mining_dealer_license_no', 
      (body.miningDealerLicenseNo as string).trim().toLowerCase(),
    ])
    .whereNot({ id: req.params.id })
    .first()
  if (duplicate) {
    res.status(409).json({ message: 'A seller with this license number already exists' })
    return
  }

  const now = new Date()

  await db.transaction(async (trx) => {
    await trx('sellers')
      .where({ id: req.params.id })
      .update({
        name: (body.name as string).trim(),
        mining_dealer_license_no: (body.miningDealerLicenseNo as string).trim(),
        tin_vrn_no: (body.tinVrnNo as string).trim(),
        postal_address: typeof body.postalAddress === 'string' ? body.postalAddress.trim() : null,
        region_id: hasRegion ? body.regionId : null,
        district_id: hasDistrict ? body.districtId : null,
        phone: typeof body.phone === 'string' ? body.phone.trim() : null,
        email: typeof body.email === 'string' ? body.email.trim() : null,
        seller_type: sellerType,
        updated_at: now,
      })

    // Bank accounts used to be replaced wholesale (delete-all, reinsert
    // fresh), but gold_purchase_agreements.seller_bank_account_id now
    // references this table with ON DELETE RESTRICT - blindly deleting an
    // account still used by an existing agreement throws an FK violation
    // and crashes the request. Match existing rows by account_no instead,
    // updating in place (keeping their id, and any FK reference valid)
    // and only deleting rows that are both removed from the form and not
    // referenced by any agreement.
    const existingAccounts = await trx('seller_bank_accounts').where({ seller_id: req.params.id })
    const existingByAccountNo = new Map(existingAccounts.map((a) => [a.account_no, a]))
    const submittedAccountNos = new Set(accountsInput.map((a) => a.accountNo.trim()))

    const removedAccounts = existingAccounts.filter((a) => !submittedAccountNos.has(a.account_no))
    if (removedAccounts.length > 0) {
      const referenced = await trx('gold_purchase_agreements')
        .whereIn(
          'seller_bank_account_id',
          removedAccounts.map((a) => a.id),
        )
        .select('seller_bank_account_id')
      const referencedIds = new Set(referenced.map((r) => r.seller_bank_account_id))
      const removableIds = removedAccounts.filter((a) => !referencedIds.has(a.id)).map((a) => a.id)
      if (removableIds.length > 0) {
        await trx('seller_bank_accounts').whereIn('id', removableIds).del()
      }
      // Accounts still tied to an agreement are left in place even though
      // they were dropped from the form - they can't be removed without
      // also removing the agreement that references them.
    }

    const hasPrimary = accountsInput.some((a) => a.isPrimary)
    for (const [i, a] of accountsInput.entries()) {
      const accountNo = a.accountNo.trim()
      const existing = existingByAccountNo.get(accountNo)
      const isPrimary = hasPrimary ? Boolean(a.isPrimary) : i === 0
      if (existing) {
        await trx('seller_bank_accounts').where({ id: existing.id }).update({
          bank_branch_id: a.bankBranchId,
          account_holder_name: a.accountHolderName.trim(),
          is_primary: isPrimary,
        })
      } else {
        await trx('seller_bank_accounts').insert({
          id: nextId(),
          seller_id: req.params.id,
          bank_branch_id: a.bankBranchId,
          account_no: accountNo,
          account_holder_name: a.accountHolderName.trim(),
          is_primary: isPrimary,
          created_at: now,
        })
      }
    }
  })

  const sellerRow = await sellersQuery().where('s.id', req.params.id).first()
  const accountRows = await bankAccountsQuery().where('sba.seller_id', req.params.id)
  res.json(toSeller(sellerRow as SellerRow, accountRows))
})

/**
 * Soft delete: a seller is referenced by its bank accounts and (soon)
 * gold purchase agreements, so this deactivates rather than removing the
 * row - keeps history intact while taking it out of active pick lists.
 * Idempotent: deleting an already-inactive seller is a no-op.
 */
router.delete('/:id', async (req, res) => {
  const existingSeller = await db<SellerRow>('sellers').where({ id: req.params.id }).first()
  if (!existingSeller) {
    res.status(404).json({ message: 'Seller not found' })
    return
  }

  await db('sellers').where({ id: req.params.id }).update({ status: 'inactive', updated_at: new Date() })

  const sellerRow = await sellersQuery().where('s.id', req.params.id).first()
  const accountRows = await bankAccountsQuery().where('sba.seller_id', req.params.id)
  res.json(toSeller(sellerRow as SellerRow, accountRows))
})

/** Reverses the soft delete above. */
router.post('/:id/activate', async (req, res) => {
  const existingSeller = await db<SellerRow>('sellers').where({ id: req.params.id }).first()
  if (!existingSeller) {
    res.status(404).json({ message: 'Seller not found' })
    return
  }

  await db('sellers').where({ id: req.params.id }).update({ status: 'active', updated_at: new Date() })

  const sellerRow = await sellersQuery().where('s.id', req.params.id).first()
  const accountRows = await bankAccountsQuery().where('sba.seller_id', req.params.id)
  res.json(toSeller(sellerRow as SellerRow, accountRows))
})

export default router
