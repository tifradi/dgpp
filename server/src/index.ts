import cors from 'cors'
import express from 'express'
import authRouter from './routes/auth.js'
import banksRouter from './routes/banks.js'
import countriesRouter from './routes/countries.js'
import custodianInstitutionsRouter from './routes/custodianInstitutions.js'
import custodiansRouter from './routes/custodians.js'
import exchangeRatesRouter from './routes/exchangeRates.js'
import goldHoldingsRouter from './routes/goldHoldings.js'
import goldPurchaseAgreementsRouter from './routes/goldPurchaseAgreements.js'
import indicatorsRouter from './routes/indicators.js'
import refineriesRouter from './routes/refineries.js'
import refineryBatchesRouter from './routes/refineryBatches.js'
import registrationsRouter from './routes/registrations.js'
import regionsRouter from './routes/regions.js'
import roleAssignmentsRouter from './routes/roleAssignments.js'
import rolesRouter from './routes/roles.js'
import sellersRouter from './routes/sellers.js'
import transportationPermitsRouter from './routes/transportationPermits.js'
import usersRouter from './routes/users.js'
import { requireAuth } from './middleware/requireAuth.js'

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
app.use('/api/users', requireAuth, usersRouter)
app.use('/api/roles', requireAuth, rolesRouter)
app.use('/api/role-assignments', requireAuth, roleAssignmentsRouter)
app.use('/api/registrations', requireAuth, registrationsRouter)
app.use('/api/sellers', requireAuth, sellersRouter)
app.use('/api/banks', requireAuth, banksRouter)
app.use('/api/regions', requireAuth, regionsRouter)
app.use('/api/refineries', requireAuth, refineriesRouter)
app.use('/api/countries', requireAuth, countriesRouter)
app.use('/api/custodian-institutions', requireAuth, custodianInstitutionsRouter)
app.use('/api/custodians', requireAuth, custodiansRouter)
app.use('/api/gold-holdings', requireAuth, goldHoldingsRouter)
app.use('/api/transportation-permits', requireAuth, transportationPermitsRouter)
app.use('/api/refinery-batches', requireAuth, refineryBatchesRouter)
app.use('/api/gold-purchase-agreements', requireAuth, goldPurchaseAgreementsRouter)

app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`)
})
