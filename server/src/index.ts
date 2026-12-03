import 'dotenv/config'
import cors from 'cors'
import express from 'express'
import authRouter from './routes/auth.js'
import banksRouter from './routes/banks.js'
import countriesRouter from './routes/countries.js'
import creditorsRouter from './routes/creditors.js'
import custodianInstitutionsRouter from './routes/custodianInstitutions.js'
import custodiansRouter from './routes/custodians.js'
import exchangeRatesRouter from './routes/exchangeRates.js'
import goldHoldingsRouter from './routes/goldHoldings.js'
import goldPurchaseAgreementsRouter from './routes/goldPurchaseAgreements.js'
import icbsSettingsRouter from './routes/icbsSettings.js'
import indicatorsRouter from './routes/indicators.js'
import invoicesRouter from './routes/invoices.js'
import lsmConsignmentsRouter from './routes/lsmConsignments.js'
import mineralMarketsRouter from './routes/mineralMarkets.js'
import mineralPricesRouter from './routes/mineralPrices.js'
import mineralTypesRouter from './routes/mineralTypes.js'
import miningLicensesRouter from './routes/miningLicenses.js'
import paymentInstructionsRouter from './routes/paymentInstructions.js'
import permitTrackerRouter from './routes/permitTracker.js'
import refineriesRouter from './routes/refineries.js'
import refineryBatchesRouter from './routes/refineryBatches.js'
import regionsRouter from './routes/regions.js'
import roleAssignmentsRouter from './routes/roleAssignments.js'
import rolesRouter from './routes/roles.js'
import sellersRouter from './routes/sellers.js'
import transportationPermitsRouter from './routes/transportationPermits.js'
import usersRouter from './routes/users.js'
import { requireAuth } from './middleware/requireAuth.js'
import { requireRole } from './middleware/requireRole.js'
import { startIcbsWorker } from './lib/icbs.js'

const app = express()
const port = process.env.PORT ?? 4000

app.use(cors())
app.use(express.json())

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' })
})

app.use('/api/auth', authRouter)
app.use('/api/indicators', requireAuth, indicatorsRouter)
app.use('/api/exchange-rates', requireAuth, exchangeRatesRouter)
app.use('/api/users', requireAuth, requireRole('Administrator'), usersRouter)
app.use('/api/roles', requireAuth, requireRole('Administrator'), rolesRouter)
app.use('/api/role-assignments', requireAuth, requireRole('Administrator'), roleAssignmentsRouter)
app.use('/api/icbs-settings', requireAuth, requireRole('Administrator'), icbsSettingsRouter)
app.use('/api/permit-tracker', permitTrackerRouter)
app.use('/api/payment-instructions', paymentInstructionsRouter)
app.use('/api/sellers', requireAuth, sellersRouter)
app.use('/api/banks', requireAuth, banksRouter)
app.use('/api/regions', requireAuth, regionsRouter)
app.use('/api/refineries', requireAuth, refineriesRouter)
app.use('/api/mineral-types', requireAuth, mineralTypesRouter)
app.use('/api/mineral-markets', requireAuth, mineralMarketsRouter)
app.use('/api/mineral-prices', requireAuth, mineralPricesRouter)
app.use('/api/mining-licenses', requireAuth, miningLicensesRouter)
app.use('/api/countries', requireAuth, countriesRouter)
app.use('/api/custodian-institutions', requireAuth, custodianInstitutionsRouter)
app.use('/api/custodians', requireAuth, custodiansRouter)
app.use('/api/gold-holdings', requireAuth, goldHoldingsRouter)
app.use('/api/transportation-permits', requireAuth, transportationPermitsRouter)
app.use('/api/refinery-batches', requireAuth, refineryBatchesRouter)
app.use('/api/gold-purchase-agreements', requireAuth, goldPurchaseAgreementsRouter)
app.use('/api/lsm-consignments', requireAuth, lsmConsignmentsRouter)
app.use('/api/invoices', requireAuth, invoicesRouter)
app.use('/api/creditors', requireAuth, creditorsRouter)

app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`)
  startIcbsWorker()
})
