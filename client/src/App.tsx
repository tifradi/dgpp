import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './components/auth/ProtectedRoute'
import { DashboardLayout } from './components/layout/DashboardLayout'
import { AuthProvider } from './context/AuthContext'
import { Dashboard } from './pages/Dashboard'
import { Login } from './pages/Login'
import { AdminRoleAssignments } from './pages/admin/RoleAssignments'
import { IcbsSetup } from './pages/admin/IcbsSetup'
import { AdminRoles } from './pages/admin/Roles'
import { AdminUsers } from './pages/admin/Users'
import { ApprovalsInbox } from './pages/approvals/ApprovalsInbox'
import { BankDetail } from './pages/banks/BankDetail'
import { BanksList } from './pages/banks/BanksList'
import { CountriesList } from './pages/custodians/CountriesList'
import { CustodiansList } from './pages/custodians/CustodiansList'
import { InstitutionsList } from './pages/custodians/InstitutionsList'
import { GoldHoldingsList } from './pages/goldHoldings/GoldHoldingsList'
import { MineralPricesList } from './pages/mineralPrices/MineralPricesList'
import { MineralMarketsList } from './pages/minerals/MineralMarketsList'
import { MineralTypesList } from './pages/minerals/MineralTypesList'
import { MiningLicensesList } from './pages/minerals/MiningLicensesList'
import { PermitTracker } from './pages/permitTracker/PermitTracker'
import { SellerTrack } from './pages/permitTracker/SellerTrack'
import { AgreementDetail } from './pages/processes/agreements/AgreementDetail'
import { AgreementNew } from './pages/processes/agreements/AgreementNew'
import { AgreementsList } from './pages/processes/agreements/AgreementsList'
import { AgreementPrintGpa } from './pages/processes/agreements/print/AgreementPrintGpa'
import { AgreementPrintPermits } from './pages/processes/agreements/print/AgreementPrintPermits'
import { AgreementPrintReceipts } from './pages/processes/agreements/print/AgreementPrintReceipts'
import { LsmConsignmentNew } from './pages/processes/lsmConsignments/LsmConsignmentNew'
import { LsmConsignmentsList } from './pages/processes/lsmConsignments/LsmConsignmentsList'
import { PermitNew } from './pages/processes/permits/PermitNew'
import { PermitsList } from './pages/processes/permits/PermitsList'
import { RefineryBatchDetail } from './pages/processes/refineryBatches/RefineryBatchDetail'
import { RefineryBatchNew } from './pages/processes/refineryBatches/RefineryBatchNew'
import { RefineryBatchesList } from './pages/processes/refineryBatches/RefineryBatchesList'
import { RefineriesList } from './pages/refineries/RefineriesList'
import { RegionDetail } from './pages/regions/RegionDetail'
import { RegionsList } from './pages/regions/RegionsList'
import { CreditorStatement } from './pages/creditors/CreditorStatement'
import { CreditorsList } from './pages/creditors/CreditorsList'
import { InvoicesList } from './pages/invoices/InvoicesList'
import { PaymentInstructionsList } from './pages/paymentInstructions/PaymentInstructionsList'
import { LsmSettlementReport } from './pages/reports/LsmSettlementReport'
import { SellerDetail } from './pages/sellers/SellerDetail'
import { SellerEdit } from './pages/sellers/SellerEdit'
import { SellerNew } from './pages/sellers/SellerNew'
import { SellersList } from './pages/sellers/SellersList'

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/track" element={<SellerTrack />} />
          <Route
            path="/processes/agreements/:id/print/gpa"
            element={
              <ProtectedRoute>
                <AgreementPrintGpa />
              </ProtectedRoute>
            }
          />
          <Route
            path="/processes/agreements/:id/print/receipts"
            element={
              <ProtectedRoute>
                <AgreementPrintReceipts />
              </ProtectedRoute>
            }
          />
          <Route
            path="/processes/agreements/:id/print/permits"
            element={
              <ProtectedRoute>
                <AgreementPrintPermits />
              </ProtectedRoute>
            }
          />
          <Route
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<Dashboard />} />
            <Route path="/approvals" element={<ApprovalsInbox />} />
            <Route path="/admin/users" element={<AdminUsers />} />
            <Route path="/admin/roles" element={<AdminRoles />} />
            <Route path="/admin/role-assignments" element={<AdminRoleAssignments />} />
            <Route path="/admin/icbs-setup" element={<IcbsSetup />} />
            <Route path="/sellers" element={<SellersList />} />
            <Route path="/sellers/new" element={<SellerNew />} />
            <Route path="/sellers/:id" element={<SellerDetail />} />
            <Route path="/sellers/:id/edit" element={<SellerEdit />} />
            <Route path="/banks" element={<BanksList />} />
            <Route path="/banks/:id" element={<BankDetail />} />
            <Route path="/regions" element={<RegionsList />} />
            <Route path="/regions/:id" element={<RegionDetail />} />
            <Route path="/refineries" element={<RefineriesList />} />
            <Route path="/custodians" element={<CustodiansList />} />
            <Route path="/custodians/countries" element={<CountriesList />} />
            <Route path="/custodians/institutions" element={<InstitutionsList />} />
            <Route path="/gold-holdings" element={<GoldHoldingsList />} />
            <Route path="/permit-tracker" element={<PermitTracker />} />
            <Route path="/processes/permits" element={<PermitsList />} />
            <Route path="/processes/permits/new" element={<PermitNew />} />
            <Route path="/mineral-types" element={<MineralTypesList />} />
            <Route path="/mineral-markets" element={<MineralMarketsList />} />
            <Route path="/mining-licenses" element={<MiningLicensesList />} />
            <Route path="/mineral-prices" element={<MineralPricesList />} />
            <Route path="/processes/refinery-batches" element={<RefineryBatchesList />} />
            <Route path="/processes/refinery-batches/new" element={<RefineryBatchNew />} />
            <Route path="/processes/refinery-batches/:id" element={<RefineryBatchDetail />} />
            <Route path="/processes/agreements" element={<AgreementsList />} />
            <Route path="/processes/agreements/new" element={<AgreementNew />} />
            <Route path="/processes/agreements/:id" element={<AgreementDetail />} />
            <Route path="/processes/lsm-consignments" element={<LsmConsignmentsList />} />
            <Route path="/processes/lsm-consignments/new" element={<LsmConsignmentNew />} />
            <Route path="/invoices" element={<InvoicesList />} />
            <Route path="/payment-instructions" element={<PaymentInstructionsList />} />
            <Route path="/creditors" element={<CreditorsList />} />
            <Route path="/creditors/:sellerId" element={<CreditorStatement />} />
            <Route path="/reports/lsm-settlement" element={<LsmSettlementReport />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
