import { describe, expect, it } from "vitest";
import { ownerChoices, personLabel, tasksForOwner } from "@/features/work/owner-filter";

const tasks = [
  { id: "phase", parentTaskId: null, title: "Phase" },
  { assigneeId: "ada", id: "group", parentTaskId: "phase", title: "Billing" },
  { assignee: { firstName: "Ada", lastName: "Lovelace" }, assigneeId: "ada", id: "ada-task", parentTaskId: "group" },
  { assigneeId: "ram", id: "ram-task", parentTaskId: "group" },
  { id: "open", parentTaskId: "phase" },
];

describe("owner filter", () => {
  it("keeps a person's task and the folders above it", () => {
    expect(tasksForOwner(tasks, "all")).toBe(tasks);
    expect(tasksForOwner(tasks, "ada").map((task) => task.id)).toEqual(["phase", "group", "ada-task"]);
    expect(tasksForOwner(tasks, "unassigned").map((task) => task.id)).toEqual(["phase", "open"]);
  });

  it("uses an email when the stored name is a placeholder", () => {
    expect(personLabel({ email: "ada@example.com", firstName: "member", lastName: "Project" })).toBe("ada@example.com");
    expect(personLabel({ firstName: "Ada", lastName: "Lovelace" })).toBe("Ada Lovelace");
  });

  it("names the people who own work, with unassigned first", () => {
    expect(ownerChoices(tasks)).toEqual([
      { id: "unassigned", label: "Unassigned" },
      { id: "ada", label: "Ada Lovelace" },
      { id: "ram", label: "Person" },
    ]);
  });
});