import { Suspense, lazy, useEffect, useState, type ReactElement } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { adminAuthService, isStagingTestAdminMode } from "./services/auth/adminAuthService";
import { AdminLayout } from "./layouts/AdminLayout";
import { DashboardPage } from "./pages/DashboardPage";
import { LoginPage } from "./pages/LoginPage";
import { PlannedPage } from "./pages/PlannedPage";
import { SakhiQuoteLoader } from "./components/SakhiQuoteLoader";
import { PasswordResetPage } from "./pages/PasswordResetPage";

const MemberManagementPage = lazy(() =>
  import("./pages/MemberManagementPage").then((m) => ({ default: m.MemberManagementPage })),
);
const EligibilityReviewPage = lazy(() =>
  import("./pages/EligibilityReviewPage").then((m) => ({ default: m.EligibilityReviewPage })),
);
const CommunityManagementPage = lazy(() =>
  import("./pages/CommunityManagementPage").then((m) => ({ default: m.CommunityManagementPage })),
);
const ModerationPage = lazy(() =>
  import("./pages/ModerationPage").then((m) => ({ default: m.ModerationPage })),
);
const ComplaintsManagementPage = lazy(() =>
  import("./pages/ComplaintsManagementPage").then((m) => ({ default: m.ComplaintsManagementPage })),
);
const SafetyConsolePage = lazy(() =>
  import("./pages/SafetyConsolePage").then((m) => ({ default: m.SafetyConsolePage })),
);
const StagingTestAccessPage = lazy(() =>
  import("./pages/StagingTestAccessPage").then((m) => ({ default: m.StagingTestAccessPage })),
);
const RegistrationPolicyPage = lazy(() =>
  import("./pages/RegistrationPolicyPage").then((m) => ({ default: m.RegistrationPolicyPage })),
);
const AdminRolesAndConfigPage = lazy(() =>
  import("./pages/AdminRolesAndConfigPage").then((m) => ({ default: m.AdminRolesAndConfigPage })),
);
const BusinessManagementPage = lazy(() =>
  import("./pages/BusinessManagementPage").then((m) => ({ default: m.BusinessManagementPage })),
);
const VisualStudioPage = lazy(() =>
  import("./pages/VisualStudioPage").then((m) => ({ default: m.VisualStudioPage })),
);
const LegalPoliciesPage = lazy(() =>
  import("./pages/LegalPoliciesPage").then((m) => ({ default: m.LegalPoliciesPage })),
);

function RoleProtectedRoute({
  path,
  element,
}: {
  path: string;
  element: ReactElement;
}) {
  if (!adminAuthService.canAccessRoute(path)) {
    return <Navigate to={adminAuthService.getDefaultLandingRoute()} replace />;
  }
  return element;
}

function AppRoutes() {
  const [isSignedIn, setIsSignedIn] = useState(() => adminAuthService.hasActiveSession());
  const [checkingSession, setCheckingSession] = useState(
    () => isStagingTestAdminMode || Boolean(adminAuthService.getToken()),
  );
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [passwordResetRequired, setPasswordResetRequired] = useState(false);
  const canAccessFullWorkspace =
    !isStagingTestAdminMode || adminAuthService.isFullStagingAdminSession();
  const landingPath = passwordResetRequired
    ? "/password-reset"
    : canAccessFullWorkspace
      ? adminAuthService.getDefaultLandingRoute()
      : "/test-access";

  useEffect(() => {
    const token = adminAuthService.getToken();
    if (!isStagingTestAdminMode && !token) return;
    adminAuthService
      .validateExistingSession()
      .then((session) => {
        setPasswordResetRequired(Boolean(session.mustResetPassword));
        setIsSignedIn(true);
      })
      .catch(() => {
        adminAuthService.clearLocalSession();
        setPasswordResetRequired(false);
        setIsSignedIn(false);
      })
      .finally(() => setCheckingSession(false));
  }, []);

  async function enterAdmin(token: string, mfaCode?: string) {
    const result = await adminAuthService.authenticate(token, mfaCode);
    if (result.authenticated) {
      setPasswordResetRequired(Boolean(result.mustResetPassword));
      setIsSignedIn(true);
    }
    return result;
  }

  async function enterAdminWithCredentials(identifier: string, password: string, mfaCode: string) {
    const session = await adminAuthService.authenticateWithCredentials(identifier, password, mfaCode);
    setPasswordResetRequired(Boolean(session.mustResetPassword));
    setIsSignedIn(true);
  }

  async function endSession() {
    setLogoutError(null);
    try {
      await adminAuthService.signOut();
      setPasswordResetRequired(false);
      setIsSignedIn(false);
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : "The server did not confirm logout.");
    }
  }

  if (checkingSession) {
    return (
      <main className="admin-session-check" role="status">
        <SakhiQuoteLoader statusLabel="Checking reviewer session..." />
      </main>
    );
  }

  return (
    <>
    {logoutError && <div role="alert" className="admin-auth-error">{logoutError}</div>}
    <Suspense fallback={<main className="admin-session-check" role="status"><SakhiQuoteLoader statusLabel="Loading workspace module..." /></main>}>
    <Routes>
      <Route
        path="/password-reset"
        element={
          isSignedIn && passwordResetRequired ? (
            <PasswordResetPage
              onComplete={() => {
                setPasswordResetRequired(false);
                setIsSignedIn(false);
              }}
            />
          ) : (
            <Navigate to={isSignedIn ? landingPath : "/login"} replace />
          )
        }
      />
      <Route
        path="/login"
        element={
          isSignedIn ? <Navigate to={landingPath} replace /> : <LoginPage onAuthenticate={enterAdmin} onCredentialAuthenticate={enterAdminWithCredentials} />
        }
      />
      <Route path="/" element={<Navigate to={landingPath} replace />} />
      <Route
        element={
          isSignedIn ? (
            passwordResetRequired ? <Navigate to="/password-reset" replace /> : <AdminLayout onSignOut={endSession} />
          ) : <Navigate to="/login" replace />
        }
      >
        {isStagingTestAdminMode && (
          <Route
            path="/test-access"
            element={<StagingTestAccessPage onSignOut={endSession} embedded />}
          />
        )}
        <Route
          path="/dashboard"
          element={
            canAccessFullWorkspace ? (
              <RoleProtectedRoute path="/dashboard" element={<DashboardPage />} />
            ) : (
              <Navigate to="/test-access" replace />
            )
          }
        />
        <Route
          path="/analytics"
          element={
            canAccessFullWorkspace ? (
              <RoleProtectedRoute path="/analytics" element={<DashboardPage />} />
            ) : (
              <Navigate to="/test-access" replace />
            )
          }
        />
        <Route
          path="/action-center"
          element={
            canAccessFullWorkspace ? (
              <RoleProtectedRoute path="/action-center" element={<ModerationPage section="action-center" />} />
            ) : (
              <Navigate to="/test-access" replace />
            )
          }
        />
        <Route
          path="/members"
          element={
            canAccessFullWorkspace ? (
              <RoleProtectedRoute
                path="/members"
                element={<MemberManagementPage isStagingTest={isStagingTestAdminMode} />}
              />
            ) : (
              <Navigate to="/test-access" replace />
            )
          }
        />
        <Route
          path="/verification"
          element={
            canAccessFullWorkspace ? (
              <RoleProtectedRoute path="/verification" element={<EligibilityReviewPage />} />
            ) : (
              <Navigate to="/test-access" replace />
            )
          }
        />
        <Route
          path="/verifications"
          element={
            canAccessFullWorkspace ? (
              <RoleProtectedRoute path="/verifications" element={<EligibilityReviewPage />} />
            ) : (
              <Navigate to="/test-access" replace />
            )
          }
        />
        <Route
          path="/community"
          element={
            canAccessFullWorkspace ? (
              <RoleProtectedRoute path="/community" element={<CommunityManagementPage />} />
            ) : (
              <Navigate to="/test-access" replace />
            )
          }
        />
        <Route
          path="/wellness"
          element={
            canAccessFullWorkspace ? (
              <RoleProtectedRoute path="/wellness" element={<ModerationPage section="wellness" />} />
            ) : (
              <Navigate to="/test-access" replace />
            )
          }
        />
        <Route
          path="/moderation"
          element={
            canAccessFullWorkspace ? (
              <RoleProtectedRoute
                path="/moderation"
                element={<ModerationPage section="moderation" />}
              />
            ) : (
              <Navigate to="/test-access" replace />
            )
          }
        />
        <Route
          path="/complaints"
          element={
            canAccessFullWorkspace ? (
              <RoleProtectedRoute
                path="/complaints"
                element={<ComplaintsManagementPage />}
              />
            ) : (
              <Navigate to="/test-access" replace />
            )
          }
        />
        <Route
          path="/emergency"
          element={
            canAccessFullWorkspace ? (
              <RoleProtectedRoute path="/emergency" element={<SafetyConsolePage />} />
            ) : (
              <Navigate to="/test-access" replace />
            )
          }
        />
        <Route
          path="/businesses"
          element={
            canAccessFullWorkspace ? (
              <RoleProtectedRoute
                path="/businesses"
                element={<BusinessManagementPage />}
              />
            ) : (
              <Navigate to="/test-access" replace />
            )
          }
        />
        <Route
          path="/visual-studio"
          element={
            canAccessFullWorkspace ? (
              <RoleProtectedRoute
                path="/visual-studio"
                element={<VisualStudioPage />}
              />
            ) : (
              <Navigate to="/test-access" replace />
            )
          }
        />
        <Route
          path="/legal-policies"
          element={
            canAccessFullWorkspace ? (
              <RoleProtectedRoute
                path="/legal-policies"
                element={<LegalPoliciesPage />}
              />
            ) : (
              <Navigate to="/test-access" replace />
            )
          }
        />
        <Route
          path="/admin-users"
          element={
            canAccessFullWorkspace ? (
              <RoleProtectedRoute
                path="/admin-users"
                element={<AdminRolesAndConfigPage />}
              />
            ) : (
              <Navigate to="/test-access" replace />
            )
          }
        />
        <Route
          path="/audit-security"
          element={
            canAccessFullWorkspace ? (
              <RoleProtectedRoute
                path="/audit-security"
                element={<ModerationPage section="audit" />}
              />
            ) : (
              <Navigate to="/test-access" replace />
            )
          }
        />
        <Route
          path="/integrations"
          element={
            canAccessFullWorkspace ? (
              <RoleProtectedRoute
                path="/integrations"
                element={<ModerationPage section="integrations" />}
              />
            ) : (
              <Navigate to="/test-access" replace />
            )
          }
        />
        <Route
          path="/settings"
          element={
            canAccessFullWorkspace ? (
              <RoleProtectedRoute
                path="/settings"
                element={<RegistrationPolicyPage />}
              />
            ) : (
              <Navigate to="/test-access" replace />
            )
          }
        />
        <Route
          path="*"
          element={
            canAccessFullWorkspace ? (
              <PlannedPage />
            ) : (
              <Navigate to="/test-access" replace />
            )
          }
        />
      </Route>
      <Route path="*" element={<Navigate to={landingPath} replace />} />
    </Routes>
    </Suspense>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
