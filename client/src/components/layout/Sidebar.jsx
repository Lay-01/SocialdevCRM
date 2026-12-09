"use client";

import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { NAV_SECTIONS } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { useBusinessIdentity } from "@/lib/businessIdentity";
import { usePermissions } from "@/lib/permissions";
import RequestPermissionModal from "@/components/auth/RequestPermissionModal";

/**
 * Primary navigation.
 *
 * All sections are always visible. When a user without read access clicks a
 * module, a "Request Permission" modal opens so they can ask the owner.
 * Dashboard and Office are always accessible.
 */
export default function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) {
  const { pathname } = useLocation();
  const { user, can, isOwner: isOwnerUser } = usePermissions();
  const { businessName, businessLogo } = useBusinessIdentity();

  const [requestingItem, setRequestingItem] = useState(null);

  function handleItemClick(item) {
    if (item.moduleKey === "dashboard") return;
    if (item.moduleKey === "settings") {
      if (!isOwnerUser) {
        setRequestingItem(item);
        return;
      }
    } else if (!can(item.moduleKey, "read")) {
      setRequestingItem(item);
      return;
    }
  }

  // User tags for display (non-owner users show tags instead of "Owner")
  const userTags = user && !isOwnerUser && user.tags ? user.tags.split(",").map((t) => t.trim()).filter(Boolean) : [];

  return (
    <>
      {/* Mobile backdrop — click to dismiss */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      ) : null}

      <aside
        id="sidebar"
        aria-label="Main navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex flex-col border-r border-slate-200 bg-sidebar",
          "transition-[width,transform] duration-200 ease-in-out lg:static lg:translate-x-0",
          collapsed ? "lg:w-24" : "lg:w-64",
          "w-64",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Brand + collapse / expand toggle (top) */}
        <div
          className={cn(
            "flex h-16 items-center gap-2 border-b border-slate-100 px-3",
            collapsed && "lg:px-2"
          )}
        >
          {businessLogo
            ? <img
                src={businessLogo}
                alt={businessName || "Business logo"}
                className="h-8 w-8 rounded-lg object-cover"
              />
            : null}
          {!collapsed ? (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">
                {businessName || "The Social Dev"}
              </p>
              <p className="text-[11px] text-slate-400">CRM Workspace</p>
              {!isOwnerUser && userTags.length > 0 && (
                <div className="flex gap-1 mt-0.5">
                  {userTags.map((tag, idx) => (
                    <span
                      key={`tag-${idx}`}
                      className="rounded-full bg-slate-100 px-2 py-0 text-[9px] font-medium text-slate-600 ring-1 ring-inset ring-slate-500/20"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ) : null}
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close menu"
            className="ml-auto rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden"
          >
            <X size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            className={cn(
              "ml-auto hidden items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:flex",
              collapsed
                ? "h-11 w-10 flex-col gap-0.5 text-[10px]"
                : "h-8 gap-1.5 px-2 text-xs"
            )}
          >
            {collapsed ? (
              <>
                <PanelLeftOpen size={16} aria-hidden="true" />
                <span>Expand</span>
              </>
            ) : (
              <>
                <PanelLeftClose size={16} aria-hidden="true" />
                <span>Collapse</span>
              </>
            )}
          </button>
        </div>

        {/* Nav groups */}
        <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 py-4">
          {NAV_SECTIONS.map((section, index) => (
            <div
              key={section.label}
              className={cn(
                "mb-5 last:mb-0",
                index > 0 && "border-t border-slate-200/60 pt-5"
              )}
            >
              {!collapsed ? (
                <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {section.label}
                </p>
              ) : null}
              <ul className="space-y-0.5">
                {section.items.map((item) => {
                  const active = pathname.startsWith(item.href);
                  const Icon = item.icon;
                    const hasAccess =
                      item.moduleKey === "dashboard" ||
                      (item.moduleKey === "settings" && isOwnerUser) ||
                      can(item.moduleKey, "read");

                  return (
                    <li key={item.href}>
                      <Link
                        to={item.href}
                        onClick={(event) => {
                          if (!hasAccess) {
                            event.preventDefault();
                            handleItemClick(item);
                            return;
                          }
                          onCloseMobile();
                        }}
                        data-tour={item.href}
                        data-tour-label={item.label}
                        aria-current={active ? "page" : undefined}
                        title={collapsed ? item.label : undefined}
                        className={cn(
                          "group flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600",
                          collapsed && "lg:justify-center lg:px-2",
                          !hasAccess
                            ? "text-slate-400 cursor-not-allowed hover:bg-slate-50"
                            : active
                              ? "bg-white text-black"
                              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                        )}
                      >
                        <Icon
                          size={18}
                          aria-hidden="true"
                          className={cn(
                            active ? "text-black" : "text-slate-400 group-hover:text-slate-500",
                            !hasAccess && "text-slate-400"
                          )}
                        />
                        {!collapsed ? item.label : null}
                        {!hasAccess && !collapsed ? (
                          <span className="ml-auto text-[9px] text-slate-400">Locked</span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </aside>

      {/* Request Permission Modal */}
      {requestingItem && (
        <RequestPermissionModal
          open={Boolean(requestingItem)}
          onClose={() => setRequestingItem(null)}
          moduleLabel={requestingItem.label}
          moduleKey={requestingItem.moduleKey}
        />
      )}
    </>
  );
}
