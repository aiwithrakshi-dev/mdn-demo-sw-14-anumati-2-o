import { lazy, Suspense, type ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { AppShell } from "@/components/app/AppShell";
import { LoadingBlock } from "@/components/product/common";
import ErrorBoundary from "@/components/ErrorBoundary";
import NotFound from "@/pages/NotFound";

const Landing = lazy(() => import("@/pages/public/Landing"));
const Login = lazy(() => import("@/pages/public/Login"));
const Signup = lazy(() => import("@/pages/public/Signup"));
const ForgotPassword = lazy(() => import("@/pages/public/ForgotPassword"));
const ResetPassword = lazy(() => import("@/pages/public/ResetPassword"));
const Invite = lazy(() => import("@/pages/public/Invite"));
const SharedReport = lazy(() => import("@/pages/public/SharedReport"));
const PublicRulePacks = lazy(() => import("@/pages/public/PublicRulePacks"));
const Legal = lazy(() => import("@/pages/public/Legal"));

const Dashboard = lazy(() => import("@/pages/app/Dashboard"));
const Onboarding = lazy(() => import("@/pages/app/Onboarding"));
const Projects = lazy(() => import("@/pages/app/Projects"));
const NewProject = lazy(() => import("@/pages/app/NewProject"));
const ProjectLayout = lazy(() => import("@/pages/app/ProjectLayout"));
const ProjectOverview = lazy(() => import("@/pages/app/ProjectOverview"));
const ProjectDrawings = lazy(() => import("@/pages/app/ProjectDrawings"));
const ProjectPlanData = lazy(() => import("@/pages/app/ProjectPlanData"));
const ProjectChecks = lazy(() => import("@/pages/app/ProjectChecks"));
const ProjectEnvelope = lazy(() => import("@/pages/app/ProjectEnvelope"));
const ProjectDocuments = lazy(() => import("@/pages/app/ProjectDocuments"));
const ProjectRevisions = lazy(() => import("@/pages/app/ProjectRevisions"));
const ProjectSubmission = lazy(() => import("@/pages/app/ProjectSubmission"));
const ProjectDeviation = lazy(() => import("@/pages/app/ProjectDeviation"));
const ProjectActivity = lazy(() => import("@/pages/app/ProjectActivity"));
const DrawingViewerPage = lazy(() => import("@/pages/app/DrawingViewerPage"));
const CheckDetail = lazy(() => import("@/pages/app/CheckDetail"));
const Reports = lazy(() => import("@/pages/app/Reports"));
const ReportDetail = lazy(() => import("@/pages/app/ReportDetail"));
const RulePacks = lazy(() => import("@/pages/app/RulePacks"));
const RulePackDetail = lazy(() => import("@/pages/app/RulePackDetail"));
const ActivityPage = lazy(() => import("@/pages/app/ActivityPage"));
const DesignSystem = lazy(() => import("@/pages/app/DesignSystem"));
const Settings = lazy(() => import("@/pages/app/Settings"));
const AdminConsole = lazy(() => import("@/pages/admin/AdminConsole"));

function PageFallback() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10">
      <LoadingBlock rows={6} />
    </div>
  );
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { me, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageFallback />;
  if (!me?.user) {
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }
  if (!me.org && location.pathname !== "/app/onboarding" && !location.pathname.startsWith("/admin")) {
    return <Navigate to="/app/onboarding" replace />;
  }
  return <>{children}</>;
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <RequireAuth>
      <AppShell>{children}</AppShell>
    </RequireAuth>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <a href="#main" className="skip-link">Skip to content</a>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/forgot" element={<ForgotPassword />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset/:token" element={<ResetPassword />} />
          <Route path="/reset-password/:token" element={<ResetPassword />} />
          <Route path="/invite/:token" element={<Invite />} />
          <Route path="/r/:token" element={<SharedReport />} />
          <Route path="/rule-packs" element={<PublicRulePacks />} />
          <Route path="/rule-packs/:packId" element={<PublicRulePacks />} />
          <Route path="/privacy" element={<Legal kind="privacy" />} />
          <Route path="/terms" element={<Legal kind="terms" />} />

          <Route path="/app/onboarding" element={<RequireAuth><Onboarding /></RequireAuth>} />
          <Route path="/app" element={<Shell><Dashboard /></Shell>} />
          <Route path="/app/projects" element={<Shell><Projects /></Shell>} />
          <Route path="/app/projects/new" element={<Shell><NewProject /></Shell>} />
          <Route path="/app/projects/:projectId" element={<Shell><ProjectLayout /></Shell>}>
            <Route index element={<ProjectOverview />} />
            <Route path="drawings" element={<ProjectDrawings />} />
            <Route path="plan-data" element={<ProjectPlanData />} />
            <Route path="checks" element={<ProjectChecks />} />
            <Route path="envelope" element={<ProjectEnvelope />} />
            <Route path="documents" element={<ProjectDocuments />} />
            <Route path="revisions" element={<ProjectRevisions />} />
            <Route path="submission" element={<ProjectSubmission />} />
            <Route path="deviation" element={<ProjectDeviation />} />
            <Route path="activity" element={<ProjectActivity />} />
          </Route>
          <Route path="/app/projects/:projectId/drawings/:drawingId" element={<Shell><DrawingViewerPage /></Shell>} />
          <Route path="/app/checks/:checkId" element={<Shell><CheckDetail /></Shell>} />
          <Route path="/app/reports" element={<Shell><Reports /></Shell>} />
          <Route path="/app/reports/:reportId" element={<Shell><ReportDetail /></Shell>} />
          <Route path="/app/rule-packs" element={<Shell><RulePacks /></Shell>} />
          <Route path="/app/rule-packs/:packId" element={<Shell><RulePackDetail /></Shell>} />
          <Route path="/app/activity" element={<Shell><ActivityPage /></Shell>} />
          <Route path="/app/design-system" element={<Shell><DesignSystem /></Shell>} />
          <Route path="/app/settings" element={<Shell><Settings /></Shell>} />
          <Route path="/app/settings/:section" element={<Shell><Settings /></Shell>} />
          <Route path="/admin" element={<Shell><AdminConsole /></Shell>} />
          <Route path="/admin/:section" element={<Shell><AdminConsole /></Shell>} />
          <Route path="/404" element={<NotFound />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
