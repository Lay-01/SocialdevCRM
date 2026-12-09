import { cn } from "@/lib/utils";
import { findOption } from "@/lib/constants";

/**
 * Monochrome status pill. All variants render in grayscale; the `color`
 * key only selects a subtle shade/weight, never an accent hue.
 */
const BADGE_COLORS = {
  blue: "bg-slate-100 text-slate-600 ring-slate-500/20",
  cyan: "bg-slate-100 text-slate-600 ring-slate-500/20",
  amber: "bg-slate-100 text-slate-700 ring-slate-500/30",
  violet: "bg-slate-100 text-slate-600 ring-slate-500/20",
  emerald: "bg-white text-black ring-slate-300",
  rose: "bg-slate-100 text-slate-900 ring-slate-400/40",
  slate: "bg-slate-100 text-slate-600 ring-slate-500/20",
};

export default function Badge({ color = "slate", className, children }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap",
        BADGE_COLORS[color] ?? BADGE_COLORS.slate,
        className
      )}
    >
      {children}
    </span>
  );
}

/** Convenience wrapper: render a Badge from a constants option ({value,label,badge}). */
export function OptionBadge({ options, value }) {
  const option = findOption(options, value);
  if (!option) return <Badge>{value}</Badge>;
  return <Badge color={option.badge}>{option.label}</Badge>;
}
