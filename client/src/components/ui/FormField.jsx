import { cn } from "@/lib/utils";

/** Shared visual classes so inputs, selects and textareas look identical. */
export const fieldClasses = cn(
  "w-full rounded-lg border-0 bg-elevated px-3 py-2 text-sm text-slate-900",
  "ring-1 ring-inset ring-slate-200 placeholder:text-slate-400",
  "focus:ring-2 focus:ring-inset focus:ring-brand-600",
  "aria-[invalid=true]:ring-rose-500 disabled:bg-slate-50 disabled:text-slate-400"
);

/**
 * Accessible form field wrapper: visible label, optional hint,
 * error message tied via aria-describedby.
 */
export default function FormField({
  label,
  htmlFor,
  hint,
  error,
  hideLabel = false,
  children,
  className,
}) {
  const describedBy = error
    ? `${htmlFor}-error`
    : hint
      ? `${htmlFor}-hint`
      : undefined;

  return (
    <div className={cn("space-y-1.5", className)}>
      <label
        htmlFor={htmlFor}
        className={cn(
          "block text-xs font-medium text-slate-700",
          hideLabel && "sr-only"
        )}
      >
        {label}
      </label>
      {typeof children === "function" ? children(describedBy) : children}
      {hint && !error ? (
        <p id={`${htmlFor}-hint`} className="text-xs text-slate-400">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-xs font-medium text-rose-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}
