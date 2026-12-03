type NamedPerson = {
  email?: string | null;
  firstName?: string | null;
  lastName?: string | null;
};

export type OwnerTask = {
  assignee?: NamedPerson | null;
  assigneeId?: string | null;
  id: string;
  parentTaskId?: string | null;
};

export type OwnerChoice = {
  id: string;
  label: string;
};

const placeholderNames = new Set(["member project", "platform_admin", "platform admin", "signed in user"]);

export function personLabel(person?: NamedPerson | null, fallback = "Unassigned") {
  const name = [person?.firstName, person?.lastName].filter(Boolean).join(" ").trim();
  if (name && !placeholderNames.has(name.toLowerCase())) return name;
  return person?.email?.trim() || fallback;
}

export function ownerChoices<T extends OwnerTask>(tasks: readonly T[]): OwnerChoice[] {
  const labels = new Map<string, string>();
  for (const task of tasks) {
    if (!task.assigneeId) continue;
    const named = task.assignee ? personLabel(task.assignee, "") : "";
    const current = labels.get(task.assigneeId);
    if (named && (!current || current === "Person")) {
      labels.set(task.assigneeId, named);
    } else if (!current) {
      labels.set(task.assigneeId, "Person");
    }
  }
  const choices = [...labels.entries()]
    .map(([id, label]) => ({ id, label }))
    .sort((left, right) => left.label.localeCompare(right.label));
  if (tasks.some((task) => !task.assigneeId)) {
    choices.unshift({ id: "unassigned", label: "Unassigned" });
  }
  return choices;
}

export function tasksForOwner<T extends OwnerTask>(tasks: readonly T[], ownerId: string): T[] {
  if (!ownerId || ownerId === "all") return tasks as T[];
  const matches = (task: T) =>
    ownerId === "unassigned" ? !task.assigneeId : task.assigneeId === ownerId;
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const keep = new Set<string>();
  for (const task of tasks) {
    if (!matches(task)) continue;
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
