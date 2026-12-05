import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './shared/auth.jsx';
import { ToastProvider } from './shared/toast.jsx';
import { AdminLayout, AdminPasswordResetPanel, CreateMilkmanPanel, RegenerateRoute } from './features/admin/AdminScreen.jsx';
import { ResetScreen } from './features/auth/ResetScreen.jsx';
import { SettingsScreen } from './features/settings/SettingsScreen.jsx';
import { HomeScreen, ModulePlaceholder } from './features/dashboard/HomeScreen.jsx';
import { LoginScreen, SetupScreen } from './features/auth/AuthScreens.jsx';
import { MembersRoute } from './features/members/MembersScreen.jsx';
import { SummaryRoute } from './features/summary/SummaryScreen.jsx';
import { RatesScreen } from './features/rates/RatesScreen.jsx';
import { EntryRoute, RecordedEntriesRoute } from './features/entries/EntryScreen.jsx';
import { PaymentsScreen } from './features/payments/PaymentsScreen.jsx';
import { MemberStatementScreen, StatementScreen } from './features/statements/StatementScreen.jsx';
import { CorrectionFormScreen, CorrectionsScreen, MemberCorrectionsScreen } from './features/corrections/CorrectionsScreen.jsx';
import { GuestOnly, RequireAuth, RootRedirect } from './app/routes.jsx';
import './App.css';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
        <Routes>
          <Route path="/" element={<RootRedirect />} />

          <Route element={<GuestOnly />}>
            <Route path="/login" element={<LoginScreen />} />
            <Route path="/setup" element={<SetupScreen />} />
            <Route path="/reset" element={<ResetScreen />} />
          </Route>

          <Route element={<RequireAuth />}>
            <Route path="/settings" element={<SettingsScreen />} />
          </Route>

          <Route element={<RequireAuth roles={['ADMIN']} />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<Navigate to="milkmen/new" replace />} />
              <Route path="milkmen/new" element={<CreateMilkmanPanel />} />
              <Route path="setup-code" element={<RegenerateRoute />} />
              <Route path="setup-code/:milkmanId" element={<RegenerateRoute />} />
              <Route path="password-reset" element={<AdminPasswordResetPanel />} />
            </Route>
          </Route>

          <Route element={<RequireAuth roles={['MILKMAN']} />}>
            <Route path="/app/members" element={<Navigate to="/app/members/producers" replace />} />
            <Route path="/app/members/monthly-summary" element={<Navigate to="/app/summary/producers" replace />} />
            <Route path="/app/members/:type" element={<MembersRoute />} />
            <Route path="/app/summary" element={<Navigate to="/app/summary/producers" replace />} />
            <Route path="/app/summary/:type" element={<SummaryRoute />} />
            <Route path="/app/rates" element={<RatesScreen />} />
            <Route path="/app/deliveries" element={<EntryRoute kind="deliveries" />} />
            <Route path="/app/collections" element={<EntryRoute kind="collections" />} />
            <Route path="/app/records/deliveries" element={<RecordedEntriesRoute kind="deliveries" />} />
            <Route path="/app/records/collections" element={<RecordedEntriesRoute kind="collections" />} />
            <Route path="/app/payments" element={<PaymentsScreen />} />
            <Route path="/app/reports" element={<StatementScreen />} />
            <Route path="/app/corrections" element={<CorrectionsScreen />} />
          </Route>

          <Route element={<RequireAuth roles={['PRODUCER', 'CONSUMER']} />}>
            <Route path="/app/statement" element={<MemberStatementScreen />} />
            <Route path="/app/my-corrections" element={<MemberCorrectionsScreen />} />
          </Route>

          <Route element={<RequireAuth roles={['MILKMAN', 'PRODUCER', 'CONSUMER']} />}>
            <Route path="/app/corrections/new" element={<CorrectionFormScreen />} />
          </Route>

          <Route element={<RequireAuth roles={['MILKMAN', 'PRODUCER', 'CONSUMER']} />}>
            <Route path="/app" element={<HomeScreen />} />
            <Route path="/app/:module" element={<ModulePlaceholder />} />
          </Route>

          <Route path="*" element={<RootRedirect />} />
        </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
