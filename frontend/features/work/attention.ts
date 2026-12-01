import {
  isOverdueWork,
  storedWorkStatus,
  workLeaves,
  type WorkCountTask,
} from "./work-count";

export type AttentionKind = "overdue" | "blocked" | "due" | "unassigned";

export type AttentionTask = WorkCountTask & {
  assigneeId?: string | null;
  title?: string | null;
};

export function attentionItems<T extends AttentionTask>(
  tasks: readonly T[],
  today: string,
): Array<{ kind: AttentionKind; task: T }> {
  const leaves = workLeaves(tasks);
  const overdue = leaves.filter((task) => isOverdueWork(task, tasks, today));
  const overdueIds = new Set(overdue.map((task) => task.id));
  const blocked = leaves.filter(
    (task) => storedWorkStatus(task.status) === "blocked" && !overdueIds.has(task.id),
  );
  const blockedIds = new Set(blocked.map((task) => task.id));
  const unassigned = leaves.filter((task) => {
    if (task.status === "done" || overdueIds.has(task.id) || blockedIds.has(task.id)) {
      return false;
    }
    return !task.assigneeId;
  });
  const unassignedIds = new Set(unassigned.map((task) => task.id));
  const weekEnd = addDays(today, 7);
  const due = leaves.filter((task) => {
    if (!task.dueDate || task.status === "done") return false;
    if (overdueIds.has(task.id) || blockedIds.has(task.id) || unassignedIds.has(task.id)) {
      return false;
    }
    const date = task.dueDate.slice(0, 10);
    return date >= today && date < weekEnd;
  });

  return [
    ...overdue.sort(byDueDate).map((task) => ({ kind: "overdue" as const, task })),
    ...blocked.sort(byDueDate).map((task) => ({ kind: "blocked" as const, task })),
    ...due.sort(byDueDate).map((task) => ({ kind: "due" as const, task })),
    ...unassigned.sort(byDueDate).map((task) => ({ kind: "unassigned" as const, task })),
  ];
}

export function attentionLabel(kind: AttentionKind) {
  if (kind === "overdue") return "Overdue";
  if (kind === "blocked") return "Blocked";
  if (kind === "due") return "Due this week";
  return "No owner";
}

function byDueDate(left: AttentionTask, right: AttentionTask) {
  return (
    (left.dueDate ?? "9999-12-31").localeCompare(right.dueDate ?? "9999-12-31") ||
    (left.title ?? "").localeCompare(right.title ?? "")
  );
}

function addDays(isoDate: string, days: number) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
