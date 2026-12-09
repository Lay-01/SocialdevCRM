"use client";

import { cn } from "@/lib/utils";

/**
 * Primary interactive control.
 * Renders a real <button> (or <a> via `as` prop usage at call sites) so
 * keyboard and screen-reader semantics are preserved.
 *
 * Security/a11y notes:
 * - `type="button"` by default prevents accidental form submissions;
 *   pass type="submit" explicitly inside forms.
 * - Disabled buttons keep their accessible name for assistive tech.
 */

const VARIANTS = {
  primary:
    "bg-white text-black hover:bg-[#e6e8ea] focus-visible:outline-white disabled:bg-slate-300 disabled:text-slate-500",
  secondary:
    "bg-elevated text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-hover focus-visible:outline-slate-400",
  danger:
    "bg-[#141414] text-white ring-1 ring-inset ring-white/15 hover:bg-[#1C1C1C] focus-visible:outline-white disabled:bg-slate-300 disabled:text-slate-500",
  ghost:
    "bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-slate-400",
};

const SIZES = {
  sm: "h-8 px-3 text-xs gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
  lg: "h-11 px-5 text-sm gap-2",
};

export default function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  disabled,
  children,
  ...rest
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={cn(
        "inline-flex items-center justify-center rounded-lg font-medium transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2",
        "disabled:cursor-not-allowed disabled:opacity-70",
        VARIANTS[variant] ?? VARIANTS.primary,
        SIZES[size] ?? SIZES.md,
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
