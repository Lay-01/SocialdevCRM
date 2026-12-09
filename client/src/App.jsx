import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Suspense, lazy, useEffect } from "react";
import AppShell from "@/components/layout/AppShell";
import { getToken, isDemoMode } from "@/services/api";
import { usePermissions } from "@/lib/permissions";
import { useIdentityState, hydrateIdentity } from "@/lib/identity";
import { LoadingSpinner, ErrorBoundary } from "@/components/ui";

const DashboardPage = lazy(() => import("@/pages/Dashboard"));
const LeadsPage = lazy(() => import("@/pages/Leads"));
const NewLeadPage = lazy(() => import("@/pages/NewLead"));
const LeadDetailPage = lazy(() => import("@/pages/LeadDetail"));
const ProjectsPage = lazy(() => import("@/pages/Projects"));
const ProjectDetailPage = lazy(() => import("@/pages/ProjectDetail"));
const ClientsPage = lazy(() => import("@/pages/Clients"));
const LostLeadsPage = lazy(() => import("@/pages/LostLeads"));
const RemindersPage = lazy(() => import("@/pages/Reminders"));
const BillsPage = lazy(() => import("@/pages/Bills"));
const WritingAssistantPage = lazy(() => import("@/pages/WritingAssistant"));
const DocumentsPage = lazy(() => import("@/pages/Documents"));
const SheetsPage = lazy(() => import("@/pages/Sheets"));
const OfficePage = lazy(() => import("@/pages/Office"));
const FollowUpsPage = lazy(() => import("@/pages/FollowUps"));
const FinancePage = lazy(() => import("@/pages/Finance"));
const AnalyticsPage = lazy(() => import("@/pages/Analytics"));
const SettingsPage = lazy(() => import("@/pages/Settings"));
const NotFoundPage = lazy(() => import("@/pages/NotFound"));
const LoginPage = lazy(() => import("@/pages/Login"));

function RequireAuth({ children }) {
  const location = useLocation();
  const { hydrated } = useIdentityState();

  // Protected pages must not mount until identity is server-confirmed, so
  // hydration is triggered here (AppShell is gated behind this component).
  useEffect(() => {
    if (getToken() && !isDemoMode() && !hydrated) {
      void hydrateIdentity();
    }
  }, [hydrated]);

  if (!getToken()) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  // Fail closed: never mount protected pages (or their data fetches) until
  // the server has confirmed this identity's role/permissions.
  if (!isDemoMode() && !hydrated) {
    return <LoadingSpinner />;
  }
  return children;
}

function RequirePermission({ moduleKey, children }) {
  const { can } = usePermissions();
  if (!can(moduleKey, "read")) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

export default function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<LoadingSpinner />}>
        <Routes>
        <Route
          element={
            <RequireAuth>
              <AppShell />
            </RequireAuth>
          }
        >
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/leads" element={<LeadsPage />} />
          <Route path="/leads/new" element={<NewLeadPage />} />
          <Route path="/leads/:id" element={<LeadDetailPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:id" element={<ProjectDetailPage />} />
          <Route path="/clients" element={<ClientsPage />} />
          <Route path="/lost-leads" element={<LostLeadsPage />} />
          <Route path="/reminders" element={<RemindersPage />} />
          <Route path="/bills" element={<BillsPage />} />
          <Route path="/writing-assistant" element={<WritingAssistantPage />} />
<Route path="/documents" element={<RequirePermission moduleKey="documents"><DocumentsPage /></RequirePermission>} />
<Route path="/sheets" element={<RequirePermission moduleKey="sheets"><SheetsPage /></RequirePermission>} />
<Route path="/office" element={<RequirePermission moduleKey="office"><OfficePage /></RequirePermission>} />
          <Route path="/follow-ups" element={<FollowUpsPage />} />
          <Route path="/finance" element={<FinancePage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
