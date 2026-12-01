import React from "react";
import { storedPriority } from "@/features/work/priority";

export function PriorityMark({ priority }: { priority?: string | null }) {
  const stored = storedPriority(priority);
  if (stored !== "critical" && stored !== "high") return null;
  const critical = stored === "critical";

  return (
    <span
      className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
        critical ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-900"
      }`}
    >
      {critical ? "Critical" : "High"}
    </span>
  );
}
