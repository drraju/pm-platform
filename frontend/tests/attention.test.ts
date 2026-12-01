import { describe, expect, it } from "vitest";
import { attentionItems, attentionLabel } from "@/features/work/attention";

const today = "2026-12-01";

describe("attention", () => {
  it("lists overdue, blocked, this week, and unassigned work once each", () => {
    const items = attentionItems(
      [
        { dueDate: "2026-11-01", id: "late", status: "todo", title: "Read API" },
        { dueDate: "2026-11-02", id: "late-blocked", status: "blocked", title: "Credentials" },
        { dueDate: "2026-12-20", id: "stuck", status: "blocked", title: "Vendor" },
        { assigneeId: "asha", dueDate: "2026-12-03", id: "soon", status: "in_progress", title: "UAT script" },
        { dueDate: "2026-12-03", id: "free", status: "todo", title: "No owner yet" },
        { assigneeId: "asha", dueDate: "2026-12-20", id: "later", status: "todo", title: "Later" },
        { assigneeId: "asha", dueDate: "2026-11-01", id: "finished", status: "done", title: "Done late" },
        { id: "phase", outlineRole: "phase", status: "todo", title: "Phase" },
      ],
      today,
    );

    expect(items.map((item) => [item.kind, item.task.title])).toEqual([
      ["overdue", "Read API"],
      ["overdue", "Credentials"],
      ["blocked", "Vendor"],
      ["due", "UAT script"],
      ["unassigned", "No owner yet"],
    ]);
    expect(attentionLabel("due")).toBe("Due this week");
    expect(attentionLabel("unassigned")).toBe("No owner");
  });
});
