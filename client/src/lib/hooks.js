import { useEffect } from "react";
import { getBusinessIdentity } from "@/lib/businessIdentity";

/** Sets the browser tab title on mount; restores nothing (SPA convention). */
export function usePageTitle(title) {
  useEffect(() => {
    const previous = document.title;
    const businessName = getBusinessIdentity().businessName || "The Social Dev";
    document.title = title ? `${title} · ${businessName}` : businessName;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
