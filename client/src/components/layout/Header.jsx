import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { findNavItem } from "@/lib/navigation";
import { Bell, Menu, Search, ChevronDown, LogOut, UserCircle } from "lucide-react";
import { logout, isDemoMode, getStoredUser } from "@/services/api";
import { resetIdentity } from "@/lib/identity";
import NotificationDrawer from "./NotificationDrawer";
import { loadNotifications } from "./notifications";
import { useBusinessIdentity, businessInitials } from "@/lib/businessIdentity";

export default function Header({ onOpenMobile }) {
  const location = useLocation();
  const navigate = useNavigate();
  const current = findNavItem(location.pathname);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);

  const [notifOpen, setNotifOpen] = useState(false);
  const [notifCount, setNotifCount] = useState(0);

  const { businessName, businessLogo } = useBusinessIdentity();
  const user = getStoredUser();
  const ownerEmail = user?.email || "";
  const ownerInitials = businessInitials(businessName);

  useEffect(() => {
    function handle(event) {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const refresh = () =>
      loadNotifications()
        .then((items) => {
          if (!cancelled) setNotifCount(items.length);
        })
        .catch(() => {
          if (!cancelled) setNotifCount(0);
        });
    refresh();
    const timer = setInterval(refresh, 60_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  async function handleSignOut() {
    await logout();
    resetIdentity();
    navigate("/login", { replace: true });
  }

  function closeNotifications() {
    setNotifOpen(false);
    loadNotifications()
      .then((items) => setNotifCount(items.length))
      .catch(() => {});
  }

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-sidebar/90 px-4 backdrop-blur sm:px-6">
      <button
        type="button"
        onClick={onOpenMobile}
        className="grid h-9 w-9 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden"
        aria-label="Open navigation"
      >
        <Menu size={20} aria-hidden="true" />
      </button>

      <div className="flex min-w-0 flex-1 items-center gap-2">
        <h1 className="truncate text-sm font-semibold text-slate-900">
          {current?.label ?? businessName ?? "The Social Dev CRM"}
        </h1>
        {isDemoMode() ? (
          <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300 ring-1 ring-white/20">
            Demo
          </span>
        ) : null}
      </div>

      <form
        className="relative hidden w-72 md:block"
        onSubmit={(event) => event.preventDefault()}
        role="search"
      >
        <Search
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          type="search"
          placeholder="Search leads, clients…"
          aria-label="Global search"
          className="h-9 w-full rounded-lg bg-[#1C1C1C] pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 ring-1 ring-inset ring-slate-200/60 focus:bg-[#141414] focus:outline-none focus:ring-2 focus:ring-slate-300"
        />
      </form>

      <button
        type="button"
        onClick={() => setNotifOpen(true)}
        className="relative grid h-9 w-9 place-items-center rounded-lg text-slate-600 hover:bg-slate-100"
        aria-label={notifCount > 0 ? `Notifications (${notifCount})` : "Notifications"}
      >
        <Bell size={19} aria-hidden="true" />
        {notifCount > 0 ? (
          <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-white px-1 text-[10px] font-semibold text-black ring-2 ring-sidebar">
            {notifCount > 9 ? "9+" : notifCount}
          </span>
        ) : null}
      </button>

      <div ref={profileRef} className="relative">
        <button
          type="button"
          onClick={() => setProfileOpen((open) => !open)}
          aria-haspopup="menu"
          aria-expanded={profileOpen}
          className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 hover:bg-slate-100"
        >
          <span className="grid h-8 w-8 place-items-center overflow-hidden rounded-full bg-white text-xs font-semibold text-black">
            {businessLogo ? (
              <img src={businessLogo} alt="" className="h-full w-full object-cover" />
            ) : (
              ownerInitials
            )}
          </span>
          <span className="hidden text-sm font-medium text-slate-700 sm:block">Owner</span>
          <ChevronDown size={15} className="hidden text-slate-400 sm:block" aria-hidden="true" />
        </button>

        {profileOpen ? (
          <div
            role="menu"
            className="absolute right-0 mt-2 w-44 rounded-xl bg-elevated py-1.5 shadow-card ring-1 ring-slate-200/60"
          >
            <div className="border-b border-slate-100 px-3 py-2">
              <p className="truncate text-xs font-medium text-slate-900">
                {ownerEmail || "Not signed in"}
              </p>
              <p className="text-[11px] text-slate-400">Workspace owner</p>
            </div>
            <Link
              to="/settings"
              role="menuitem"
              className="flex items-center gap-2 px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              <UserCircle size={15} aria-hidden="true" /> Profile &amp; settings
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              role="menuitem"
              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-900"
            >
              <LogOut size={15} aria-hidden="true" /> Sign out
            </button>
          </div>
        ) : null}
      </div>

      <NotificationDrawer open={notifOpen} onClose={closeNotifications} />
    </header>
  );
}