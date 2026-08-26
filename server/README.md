# DGPP React Template — Server

Minimal Express + TypeScript API serving auth and the data the client displays.

## Auth flow

Two-step sign-in: email/password, then a one-time code sent to the
user's email and registered phone number.

- `POST /api/auth/login` — `{ email, password }` → `{ sessionId, maskedEmail, maskedPhone }` and sends an OTP.
- `POST /api/auth/resend-otp` — `{ sessionId }` → re-sends a fresh code.
- `POST /api/auth/verify-otp` — `{ sessionId, code }` → `{ token, user }` on success.
- `GET /api/auth/me` — requires `Authorization: Bearer <token>`.

`GET /api/indicators` and `GET /api/exchange-rates` also require a bearer
token.

Credentials are checked against the real `users` table (`src/lib/auth.ts#authenticateCredentials`):
email lookup (case-insensitive, must be `status: 'active'`), then a bcrypt
compare against `password_hash`. On success, the user's role names (from
`role_assignments`/`roles`) are resolved and baked into the JWT alongside
`id`/`email`/`phone` — see `AuthUser` in `src/lib/auth.ts`. Because roles are
baked in at login rather than re-checked per request, a role change takes
effect on that user's *next* login, not immediately. `DEMO_EMAIL`/
`DEMO_PASSWORD`/`DEMO_PHONE` env vars are no longer read at request time;
they only name the seeded admin account (see Administration below), which
the client's login form still pre-fills via the `DEV_EMAIL`/`DEV_PASSWORD`
constants in `client/src/pages/Login.tsx` — remove both sides before
shipping. OTP codes are logged to the console via `src/lib/notify.ts`
instead of actually being emailed/texted — swap that file for a real email
provider (e.g. nodemailer/SES) and SMS provider (e.g. Twilio/Africa's
Talking) when going to production.

## Administration

Real per-user accounts backed by MySQL (`users`/`roles`/`role_assignments`
tables), seeded via `seeds/006_users_roles.cjs` with an
Administrator/Verification Officer/Payments Officer/GFO/Verifier1/
Verifier2/Verifier3/Deputy Governor EFP role set (the last five exist for
the maker-checker-approver payment chain) and a `System Administrator`
user (`admin@gmail.com` / `admin@123`, bcrypt-hashed) holding the
Administrator role. `GET /api/users`, `GET/POST /api/roles`, and
`GET/POST/DELETE /api/role-assignments` are gated by
`requireRole('Administrator')` (`src/middleware/requireRole.ts`) — only an
authenticated user whose JWT carries that role can reach them; everyone
else gets a 403. No other route is role-gated yet.

- `GET/POST /api/users` — `{ name, email, phone, password }` (password
  hashed on create, min 6 chars). `POST /api/users/:id/reset-password` —
  `{ password }`. `DELETE /api/users/:id` — idempotent soft delete
  (`status: 'disabled'`; disabled users can no longer authenticate).
  `POST /api/users/:id/activate` reverses it.
- `GET/POST /api/roles` — `{ name, description }`.
- `GET/POST /api/role-assignments` — `{ userId, roleId }`.
  `DELETE /api/role-assignments/:id` revokes it.

## Client registration (gold assay submissions)

Models the refinery workflow: a client's gold is assayed, they either
agree with the results (submission is recorded and locked) or take the
sample elsewhere (nothing is recorded). Once submitted, a record moves
through four stages: `received` → `verification` → `processing_payment`
→ `payment_completed`.

- `GET /api/registrations` / `GET /api/registrations/:id`
- `POST /api/registrations` — `multipart/form-data` with `clientName`,
  `clientContact`, `refineryName`, `goldWeightGrams`,
  `assayPurityPercent`, `assayNotes`, `decision` (must be `"agree"`),
  and a `signedForm` file. Files land in `server/uploads/` (gitignored).
- `POST /api/registrations/:id/advance-stage` — demo-only stand-in for
  the real verification/payment integrations; moves a record to its next
  stage and, on reaching `payment_completed`, sets a computed
  `paymentAmount` (see `DEMO_GOLD_PRICE_PER_GRAM_TZS` in
  `src/routes/registrations.ts`).

## Banks (registry)

Banks and their branches - a seller's bank account references a specific
`bank_branch_id` rather than storing a bank name as free text, so the
seller form is a controlled pick from this registry instead of typing.

- `GET /api/banks` — each row includes its `branches` array.
- `GET /api/banks/:id` — a single bank with its branches.
- `POST /api/banks` — `{ name }`. Name must be unique.
- `POST /api/banks/:id/branches` — `{ name }`. Unique per bank.

Seeded with common Tanzanian banks/branches via `npm run db:seed`
(`seeds/001_banks.cjs` - idempotent and additive-only, safe to re-run).

## Regions (registry)

Tanzania's regions and districts - a seller's address references
`region_id`/`district_id` FKs rather than free text, so the seller form
is a Region → District cascading pick from this registry.

- `GET /api/regions` — each row includes its `districts` array.
- `GET /api/regions/:id` — a single region with its districts.
- `POST /api/regions` — `{ name }`. Name must be unique.
- `POST /api/regions/:id/districts` — `{ name }`. Unique per region.

Seeded with all 31 regions and ~170 districts via `npm run db:seed`
(`seeds/002_regions.cjs` - idempotent and additive-only). That list was
compiled from memory, not an authoritative source - treat it as a
starting point and correct/extend it via the Regions admin page rather
than trusting it as exhaustive or fully accurate.

## Gold sellers (registry)

Licensed dealers and their bank accounts, matching the "Details of the
Seller" section of the Gold Purchase Agreement. A seller can hold more
than one bank account, so that's a separate child table rather than a
field on `sellers`; each account points at a `bank_branches` row.

Full CRUD, with delete implemented as a soft delete (status toggle)
rather than a row removal, since sellers are referenced by their bank
accounts and will be referenced by gold purchase agreements later:

- `GET /api/sellers` / `GET /api/sellers/:id` — each row includes its
  `bankAccounts` array, with `bankName`/`branchName`/`regionName`/
  `districtName` joined in for display.
- `POST /api/sellers` / `PUT /api/sellers/:id` — `{ name,
  miningDealerLicenseNo, tinVrnNo, postalAddress, regionId, districtId,
  phone, email, bankAccounts: [{ bankBranchId, accountNo,
  accountHolderName, isPrimary }] }`. `miningDealerLicenseNo` must be
  unique; `regionId`/`districtId`/each `bankBranchId` must exist and the
  district must belong to the given region. `PUT` replaces the seller's
  bank accounts wholesale rather than diffing them.
- `DELETE /api/sellers/:id` — sets `status` to `inactive` (idempotent).
- `POST /api/sellers/:id/activate` — reverses that.

## Gold purchase pipeline (the real workflow)

The `Client Registration` process above was a simplified first pass,
built before the real Gold Purchase Agreement document was available.
This is the fuller pipeline, matching that document, and the two
coexist rather than one replacing the other:

**1. Gold registration & transportation permits** (client label "Gold
Registration") — `GET/POST /api/transportation-permits`
(`?sellerId=`/`?status=`/`?destinationRefineryId=`/`?destinationSellerId=`
filters on GET). Registers gold a seller brought to market and grants
the permit moving it on in the same action. `destinationType` is
`"refinery"` or `"seller"` (gold can move to a refinery *or* to another,
larger seller before eventually reaching a refinery) - exactly one of
`refineryId`/`destinationSellerId` is required to match. `status` starts
`in_transit`, flips to `received` once the destination takes custody.
`POST /api/transportation-permits/:id/receive` - only for
`destinationType: "seller"`: the destination seller confirms custody
directly (no receipt/assay - only refineries do that). `mineralTypeId`
(required) and `mineralMarketId` (optional) reference the two lookups
below rather than free text.

**Mineral types / mineral markets / mining licenses (registries)** —
`GET/POST /api/mineral-types`, `GET/POST /api/mineral-markets`,
`GET/POST /api/mining-licenses`, all three with `DELETE /:id`
(idempotent soft delete - `status: inactive`) and `POST /:id/activate`.
Mineral types/markets seeded with `Gold`/`Silver` and the three markets
named in the sample documents (`seeds/005_mineral_lookups.cjs`); mining
licenses (Primary Mining License / production-site codes) start empty -
not seeded, since a wrong PML code would be actively misleading rather
than just a placeholder. Reached from the Gold Registration form via
"Manage mineral types"/"Manage mineral markets"/"Manage mining licenses"
links (routed, but not in the main sidebar - same treatment as
Custodians' Countries/Institutions). The permit's `mineralTypeId`
(required), `mineralMarketId` (optional), `producedAtId` (optional)
reference these three rather than free text.

**2. Refinery batches (receiving)** — `GET/POST /api/refinery-batches`,
`GET /api/refinery-batches/:id`. Consolidates one or more `in_transit`
permits into one physical lot received at a refinery; every permit must
belong to the chosen seller *and* have that refinery as its
`destinationType: "refinery"` destination (rejects permits routed
elsewhere) - `permitIds` validated and those permits flipped to
`received` in the same transaction. `batchRef` doubles as the receipt
number the refinery gives the seller.

**3. Refinery results** — `POST /api/refinery-batches/:id/results`.
Records melted weight/purity/fine weight and the seller's `decision`
(`agreed` sets the batch to `agreed`, `disputed` sets it to `disputed` -
the UI lets a new result be recorded again after a dispute, modeling
"take the sample to another refinery"). A batch's detail response
includes its full `results` history.

**4. Gold purchase agreements** — `GET/POST /api/gold-purchase-agreements`,
`GET /api/gold-purchase-agreements/:id`, `GET
/api/gold-purchase-agreements/eligible-results` (agreed results with no
agreement yet, for the "new agreement" picker),
`POST /api/gold-purchase-agreements/:id/advance-stage` (same demo-only
4-stage tracker as Client Registration - reuses the `PaymentStage` type
and `StageTracker`/`StageBadge` components on the client, but this route
now stops at `processing_payment`; reaching `payment_completed` requires
step 5 below). An agreement references one `refinery_results` row (1:1,
enforced by a unique constraint) and one of the seller's bank accounts;
the seller/refinery/valuation figures are joined in from there rather
than re-entered.

**5. Pay seller** — `POST /api/gold-purchase-agreements/:id/pay` — `{
amountTzs, paidDate, paymentReference, paidBy, notes }`. Only valid when
the agreement is at `processing_payment`; records a row in
`agreement_payments` (1:1 with the agreement) and flips the stage to
`payment_completed` in one transaction. This is the real completion
path - the generic advance-stage demo button deliberately can't reach
`payment_completed` on its own.

## Refineries (registry)

Simple registry (name/address/phone/email), seeded with "Eyes of Africa
Limited" from the sample Gold Purchase Agreement.

- `GET /api/refineries` / `POST /api/refineries` — `{ name, address, phone, email }`.

## Custodians (registry)

Where BOT's gold reserves are held: a country, an institution, or both.
Countries and institutions are their own small controlled lists (seeded
from an approved list the user provided, not a general-purpose world
list) rather than free text.

- `GET/POST /api/countries` — `{ name }`.
- `GET/POST /api/custodian-institutions` — `{ name }`.
- `GET/POST /api/custodians` — `{ type: 'country'|'institution'|'institution_country', countryId, institutionId }`.
  Which of `countryId`/`institutionId` is required depends on `type`; the
  list response includes a joined `displayName` (e.g. "BOE, United
  Kingdom").

Seeded via `seeds/003_refineries.cjs` and `seeds/004_custodians.cjs`.

## Gold holdings (reserves)

A ledger of BOT's recorded gold reserve positions by custodian: quantity
(grams), value (TZS, optional), and an as-of date.

- `GET/POST /api/gold-holdings` — `{ custodianId, quantityGrams, valueTzs, recordedAt, notes }`.

Note: the MySQL connection sets `dateStrings: ['DATE']` (see
`src/lib/knex.ts`) so `recorded_at` round-trips as a plain `YYYY-MM-DD`
string — without that, mysql2 returns `DATE` columns as JS `Date`
objects constructed at local midnight, which can shift a day when
serialized to JSON in a non-UTC timezone (Tanzania is UTC+3).

## Database

MySQL now (via `mysql2` + Knex), with a future move to Oracle in mind —
migrations avoid vendor-specific types (no `ENUM`, decimal columns for
money/weight) and Knex's query builder supports an `oracledb` client, so
the migration files should need only light changes when that move
happens.

Defaults assume a local MySQL/MariaDB (e.g. XAMPP) with a `root` user and
no password. Override via env vars: `DB_HOST`, `DB_PORT`, `DB_USER`,
`DB_PASSWORD`, `DB_NAME` (default `dgpp`). Create the database once, then
run migrations:

```sql
CREATE DATABASE IF NOT EXISTS dgpp CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

```bash
npm run db:migrate      # apply migrations in migrations/
npm run db:rollback     # undo the last batch
npm run db:seed         # run seeds/ (currently: common Tanzanian banks/branches)
```

`knexfile.cjs` (CommonJS, for the CLI) and `src/lib/knex.ts` (TS, for the
running app) hold the same connection settings — kept in sync by hand
since it's only a few lines.

## Develop

```bash
npm install
npm run dev
```

Runs on http://localhost:4000 (override with `PORT`).

## Build

```bash
npm run build
npm start
```
