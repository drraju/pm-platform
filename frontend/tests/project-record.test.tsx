import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProjectRecord } from "@/components/projects/project-record";
import type { ApiProjectDetails } from "@/features/projects";

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
  }: {
    children: React.ReactNode;
    href: string;
  }) => <a href={href}>{children}</a>,
}));

const project = {
  customer: { id: "customer-1", name: "Northwind" },
  description: "Replace the billing feed.",
  id: "project-1",
  members: [
    {
      id: "member-1",
      role: "manager",
      user: { firstName: "Asha", lastName: "Rao" },
      userId: "user-1",
    },
  ],
  name: "Billing",
  status: "active",
  targetEndDate: "2026-12-31",
  tasks: [
    {
      dueDate: "2026-12-01",
      id: "done-gate",
      outlineRole: "gate",
      status: "done",
      title: "Design sign-off",
    },
    {
      dueDate: "2026-12-18",
      id: "next-gate",
      outlineRole: "gate",
      status: "todo",
      title: "UAT",
    },
  ],
} as ApiProjectDetails;

describe("project record", () => {
  it("shows the next unfinished milestone", () => {
    render(<ProjectRecord project={project} />);

    const link = screen.getByRole("link", { name: /UAT/ });
    expect(link).toHaveAttribute("href", "/projects/project-1/plan");
    expect(link).toHaveTextContent("2026-12-18");
    expect(screen.queryByRole("button", { name: "Save project" })).not.toBeInTheDocument();
  });

  it("lets a lead save the summary, status, and finish date", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<ProjectRecord canEdit onSave={onSave} project={project} />);

    fireEvent.change(screen.getByLabelText("Summary"), {
      target: { value: "Cut over in December." },
    });
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "paused" } });
    fireEvent.change(screen.getByLabelText("Target finish"), {
      target: { value: "2027-01-15" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save project" }));

    expect(onSave).toHaveBeenCalledWith({
      description: "Cut over in December.",
      status: "paused",
      targetEndDate: "2027-01-15",
    });
  });
});
