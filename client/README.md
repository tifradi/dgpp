# DGPP React Template — Client

React 19 + TypeScript + Vite + Tailwind CSS v4. Navy/gold palette
originally referenced from the Bank of Tanzania public site
(bot.go.tz).

Sign-in is two-step: email/password, then an OTP sent to email + phone
(see the root README and `server/README.md` for the demo credentials
and how that's wired). Once signed in, the app is an internal
dashboard with a sidebar: Administration (Users, Roles, Role
Assignment), Registry (Gold Sellers - full CRUD; Refineries; Banks;
Regions; Custodians - which link out to Countries/Institutions),
Reserves (Gold Holdings), and Processes. Processes has the real
pipeline - Gold Registration (registers gold + grants a transport
permit to a refinery *or* another larger seller, in one action) →
Refinery Receiving (consolidates permits into a batch, filtered by
both seller and destination refinery) → refinery results (recorded on
the batch detail page, agree/dispute) → Purchase Agreements (created
from an agreed result, advances through a 4-stage payment tracker,
completed via a "Pay Seller" form rather than a generic button) -
alongside the older, simplified Client Registration flow (kept as-is,
not replaced). A seller-destined permit is received via a "Mark as
received" action on that seller's own detail page instead of the
batch/receipt flow (only refineries assay gold).

## Structure

```
src/
  components/
    layout/    Sidebar, Topbar, DashboardLayout (the authenticated app shell)
    auth/      ProtectedRoute
    process/   StageTracker, StageBadge, stage labels/order
    ui/        Button, Card, StatIndicator, PageHeader, GoldCoinIcon, ...
  context/     AuthContext (two-step login state)
  pages/
    Dashboard.tsx
    admin/     Users, Roles, RoleAssignments
    sellers/   SellersList, SellerDetail, SellerForm (shared by New/Edit), SellerNew, SellerEdit
    refineries/ RefineriesList
    banks/     BanksList, BankDetail
    regions/   RegionsList, RegionDetail
    custodians/ CustodiansList, CountriesList, InstitutionsList
    goldHoldings/ GoldHoldingsList
    processes/permits/         PermitsList, PermitNew
    processes/refineryBatches/ RefineryBatchesList, RefineryBatchNew, RefineryBatchDetail
    processes/agreements/      AgreementsList, AgreementNew, AgreementDetail
    processes/ ClientRegistrationList, ClientRegistrationNew, ClientRegistrationDetail
  lib/api.ts   fetch helpers for the server API
```

`components/layout/Header.tsx`, `Footer.tsx`, `Layout.tsx` and
`pages/Home.tsx` are the original public-site-style reference (BOT's
top nav + hero + footer) from before the app became an internal
dashboard. They're no longer routed from `App.tsx` but are left in
place as a reference/starting point for a public-facing page if one is
ever needed - safe to delete if not.

## Develop

```bash
npm install
npm run dev
```

Runs on http://localhost:5173. Requests to `/api/*` are proxied to the
server (http://localhost:4000) — see `vite.config.ts`.

## Build

```bash
npm run build
```
