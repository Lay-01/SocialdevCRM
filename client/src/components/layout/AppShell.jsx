"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useNavigate, Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";
import Header from "./Header";
import CrmAssistant from "@/components/assistant/CrmAssistant";
import { useBusinessIdentity } from "@/lib/businessIdentity";
import { hydrateIdentity, resetIdentity } from "@/lib/identity";
import { initSessionTimeout, destroySessionTimeout, recordActivity } from "@/lib/session-timeout";
import { isDemoMode, getToken, logout } from "@/services/api";
import { Button, useToast } from "@/components/ui";

const SIDEBAR_COLLAPSED_KEY = "tsd-sidebar-collapsed";

/* --- localStorage as an external store (React-recommended pattern) --- */

function subscribeToCollapsePreference(callback) {
  // Cross-tab changes fire "storage"; same-tab toggles dispatch manually.
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function getCollapseSnapshot() {
  return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "true";
}

function getServerCollapseSnapshot() {
  return false; // SSR/hydration baseline: sidebar starts expanded
}

/**
 * Client-side application shell: owns responsive sidebar state and composes
 * the semantic page frame (<aside> + <header> + <main>).
 * Server components stay untouched by interactivity concerns.
 */
export default function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showSessionWarning, setShowSessionWarning] = useState(false);
  const navigate = useNavigate();
  const { businessName } = useBusinessIdentity();
  const toast = useToast();

  // Initialize session timeout on mount (survives page refreshes).
  // Destroying on unmount only stops this tab's timers — it must not
  // expire other tabs or clear the stored session.
  useEffect(() => {
    if (getToken() && !isDemoMode()) {
      initSessionTimeout(
        () => {
          setShowSessionWarning(false);
          resetIdentity();
          navigate("/login", { replace: true });
        },
        () => setShowSessionWarning(true)
      );
    }
    return () => {
      destroySessionTimeout();
    };
  }, [navigate]);

  function handleStaySignedIn() {
    setShowSessionWarning(false);
    recordActivity();
  }

  async function handleSessionSignOut() {
    setShowSessionWarning(false);
    destroySessionTimeout();
    await logout();
    resetIdentity();
    navigate("/login", { replace: true });
  }

  // Keep the identity current across tabs and devices (live mode).
  useEffect(() => {
    let refreshFailureReported = false;
    async function refreshIdentity() {
      try {
        await hydrateIdentity();
        refreshFailureReported = false;
      } catch (error) {
        if (error?.statusCode !== 401 && !refreshFailureReported) {
          refreshFailureReported = true;
          toast.error(error?.message ?? "Could not refresh your permissions.");
        }
      }
    }

    refreshIdentity();
    const refreshTimer = window.setInterval(refreshIdentity, 15_000);
    window.addEventListener("focus", refreshIdentity);

    // Redirect to login when session expires (401 from any protected request)
    function onSessionExpired() {
      resetIdentity();
      navigate("/login", { replace: true });
    }
    window.addEventListener("tsd_session_expired", onSessionExpired);

    // Refresh identity when permissions are updated by the owner (real-time sync across tabs)
    const permChannel = typeof BroadcastChannel === "undefined"
      ? null
      : new BroadcastChannel("tsd_crm_permissions");
    if (permChannel) {
      permChannel.onmessage = (event) => {
        const data = event.data || {};
        if (data.type === "PERMISSIONS_UPDATED") refreshIdentity();
      };
    }
    // localStorage fallback for permission changes
    const permStorageHandler = (event) => {
      if (event.key === "tsd_crm_permissions_updated") {
        refreshIdentity();
      }
    };
    window.addEventListener("storage", permStorageHandler);
    return () => {
      window.clearInterval(refreshTimer);
      window.removeEventListener("focus", refreshIdentity);
      window.removeEventListener("tsd_session_expired", onSessionExpired);
      window.removeEventListener("storage", permStorageHandler);
      permChannel?.close();
    };
  }, [navigate, toast]);

  const collapsed = useSyncExternalStore(
    subscribeToCollapsePreference,
    getCollapseSnapshot,
    getServerCollapseSnapshot
  );

  const toggleCollapse = () => {
    window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(!collapsed));
    // "storage" doesn't fire in the originating tab — notify listeners.
    window.dispatchEvent(new Event("storage"));
  };

  return (
    <div className="flex min-h-screen">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:text-black"
      >
        Skip to main content
      </a>

      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {isDemoMode() && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs text-amber-800">
            <strong>Demo Mode</strong> — You are exploring a sandbox. All data is stored locally in your browser and will be lost when you leave. Changes do not affect production data.
          </div>
        )}
        <Header onOpenMobile={() => setMobileOpen(true)} />
        <main
          id="main-content"
          className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 sm:p-6"
        >
          <Outlet />
        </main>
        <footer className="border-t border-slate-200 px-6 py-3 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} {businessName || "The Social Dev"} — internal CRM
        </footer>
      </div>

      {showSessionWarning && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="session-warning-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h2 id="session-warning-title" className="text-base font-semibold text-slate-900">
              You&apos;ll be signed out soon
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              For your security, this session will expire in about 2 minutes because there has been
              no activity. Stay signed in to keep working.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <Button type="button" variant="secondary" onClick={handleSessionSignOut}>
                Sign out now
              </Button>
              <Button type="button" onClick={handleStaySignedIn}>
                Stay Signed In
              </Button>
            </div>
          </div>
        </div>
      )}

      <CrmAssistant />
    </div>
  );
}

