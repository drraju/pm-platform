import React from "react";
import { ownerChoices, type OwnerTask } from "@/features/work/owner-filter";

export function OwnerSelect({
  onChange,
  tasks,
  value,
}: {
  onChange: (ownerId: string) => void;
  tasks: readonly OwnerTask[];
  value: string;
}) {
  const choices = ownerChoices(tasks);
  if (choices.length === 0) return null;
  const selected = value === "all" || choices.some((choice) => choice.id === value) ? value : "all";

  return (
    <label className="flex items-center gap-2 whitespace-nowrap text-sm font-medium text-slate-700">
      Owner
      <select
        aria-label="Owner"
        className="max-w-[16rem] rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800"
        onChange={(event) => onChange(event.target.value)}
        value={selected}
      >
        <option value="all">All owners</option>
        {choices.map((choice) => (
          <option key={choice.id} value={choice.id}>
            {choice.label}
          </option>
        ))}
      </select>
    </label>
  );
}
