import { describe, expect, it } from "vitest";
import { nextMilestone } from "@/features/work/outline-role";

describe("next milestone", () => {
  it("picks the earliest unfinished milestone and skips done ones", () => {
    const next = nextMilestone([
      { dueDate: "2026-12-01", outlineRole: "gate", status: "done", title: "Design sign-off" },
      { dueDate: "2026-12-20", outlineRole: "gate", status: "todo", title: "Go live" },
      { dueDate: "2026-11-15", outlineRole: "work", status: "todo", title: "Map invoices" },
      { plannedEndDate: "2026-11-30", taskKind: "milestone", status: "todo", title: "UAT" },
    ]);

    expect(next?.title).toBe("UAT");
  });

  it("keeps an undated milestone after every dated one", () => {
    const next = nextMilestone([
      { outlineRole: "gate", status: "todo", title: "Kickoff" },
      { dueDate: "2026-12-20", outlineRole: "gate", status: "todo", title: "Go live" },
    ]);

    expect(next?.title).toBe("Go live");
  });

  it("returns nothing when every milestone is done", () => {
    expect(
      nextMilestone([{ outlineRole: "gate", status: "done", title: "Go live" }]),
    ).toBeNull();
  });
});
