export const priorityOptions = [
  { id: "critical", label: "Critical" },
  { id: "high", label: "High" },
  { id: "medium", label: "Medium" },
  { id: "low", label: "Low" },
] as const;

export type WorkPriority = (typeof priorityOptions)[number]["id"];

type PriorityTask = {
  id: string;
  parentTaskId?: string | null;
  priority?: string | null;
};

export function storedPriority(priority?: string | null): WorkPriority {
  if (priority === "critical" || priority === "high" || priority === "medium" || priority === "low") {
    return priority;
  }
  return "medium";
}

export function priorityLabel(priority?: string | null) {
  return priorityOptions.find((option) => option.id === storedPriority(priority))?.label ?? "Medium";
}

export function matchesPriority(task: { priority?: string | null }, priority: string) {
  if (!priority || priority === "all") return true;
  return storedPriority(task.priority) === priority;
}

export function tasksForPriority<T extends PriorityTask>(tasks: readonly T[], priority: string): T[] {
  if (!priority || priority === "all") return tasks as T[];
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const keep = new Set<string>();
  for (const task of tasks) {
    if (!matchesPriority(task, priority)) continue;
    keep.add(task.id);
    let parentId = task.parentTaskId;
    const seen = new Set<string>();
    while (parentId && !seen.has(parentId)) {
      seen.add(parentId);
      keep.add(parentId);
      parentId = byId.get(parentId)?.parentTaskId ?? null;
    }
  }
  return tasks.filter((task) => keep.has(task.id));
}
