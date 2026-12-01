import { describe, expect, it } from "vitest";
import { matchesPriority, tasksForPriority } from "@/features/work/priority";

const tasks = [
  { id: "phase", parentTaskId: null, priority: "medium" },
  { id: "group", parentTaskId: "phase", priority: "low" },
  { id: "late", parentTaskId: "group", priority: "critical" },
  { id: "quiet", parentTaskId: "phase", priority: "medium" },
];

describe("priority filter", () => {
  it("keeps an urgent task and the folders above it", () => {
    expect(tasksForPriority(tasks, "all")).toBe(tasks);
    expect(tasksForPriority(tasks, "critical").map((task) => task.id)).toEqual(["phase", "group", "late"]);
    expect(matchesPriority({ priority: null }, "medium")).toBe(true);
  });
});
