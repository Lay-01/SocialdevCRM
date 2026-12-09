"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

const TOAST_STYLES = {
  success: { icon: CheckCircle2, classes: "text-slate-400" },
  error: { icon: AlertTriangle, classes: "text-slate-400" },
  info: { icon: Info, classes: "text-slate-400" },
};

const ToastContext = createContext(null);

/** Access toast feedback anywhere below the provider: const toast = useToast(); */
export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within <ToastProvider>");
  return context;
}

let nextToastId = 1;

/**
 * Global toast notifications with an aria-live region so screen readers
 * announce feedback without stealing focus.
 */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const push = useCallback(
    (type, message) => {
      const id = nextToastId++;
      setToasts((current) => [...current, { id, type, message }]);
      // Auto-dismiss after 4s; capped list prevents notification flooding.
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), 4000)
      );
      setToasts((current) => current.slice(-4));
    },
    [dismiss]
  );

  const api = useMemo(
    () => ({
      success: (message) => push("success", message),
      error: (message) => push("error", message),
      info: (message) => push("info", message),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <ol
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2"
      >
        {toasts.map((toast) => {
          const style = TOAST_STYLES[toast.type] ?? TOAST_STYLES.info;
          const Icon = style.icon;
          return (
            <li
              key={toast.id}
              className={cn(
                "pointer-events-auto flex items-start gap-3 rounded-xl bg-elevated p-4 shadow-card ring-1 ring-slate-200/60"
              )}
            >
              <Icon size={18} aria-hidden="true" className={cn("mt-0.5 shrink-0", style.classes)} />
              <p className="flex-1 text-sm text-slate-700">{toast.message}</p>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="rounded-md p-0.5 text-slate-400 hover:text-slate-600"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ol>
    </ToastContext.Provider>
  );
}
