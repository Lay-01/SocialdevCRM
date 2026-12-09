import { cn } from "@/lib/utils";

/**
 * Premium monochrome brand mark.
 * A thin-line faceted diamond ("gem") inside a near-black rounded badge with a
 * subtle white/gray outline. Pure grayscale, no gradients or accent colors.
 */
export default function Logo({ size = 36, className }) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center rounded-xl bg-black text-white ring-1 ring-white/15",
        className
      )}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        width={Math.round(size * 0.58)}
        height={Math.round(size * 0.58)}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 3 21 12 12 21 3 12Z" />
        <path d="M12 3v18M3 12h18" strokeOpacity={0.45} />
      </svg>
    </span>
  );
}