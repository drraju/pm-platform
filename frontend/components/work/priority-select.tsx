import React from "react";
import { priorityOptions } from "@/features/work/priority";

export function PrioritySelect({
  onChange,
  value,
}: {
  onChange: (priority: string) => void;
  value: string;
}) {
  const selected = value === "all" || priorityOptions.some((option) => option.id === value) ? value : "all";

  return (
    <label className="flex items-center gap-2 whitespace-nowrap text-sm font-medium text-slate-700">
      Priority
      <select
        aria-label="Priority"
        className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800"
        onChange={(event) => onChange(event.target.value)}
        value={selected}
      >
        <option value="all">All priorities</option>
        {priorityOptions.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
