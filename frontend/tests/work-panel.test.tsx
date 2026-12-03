import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WorkPanel } from "@/components/work/work-panel";
import type { ApiTask } from "@/features/projects";

const task = {
  assignee: { firstName: "Ada", lastName: "Lovelace" },
  id: "task-1",
  status: "in_progress",
  title: "Read API",
} as ApiTask;

describe("Work panel", () => {
  it("keeps a comment from changing status", () => {
    const onComment = vi.fn().mockResolvedValue(undefined);
    const onUpdate = vi.fn();
    render(
      <WorkPanel
        canComment
        canEditTitle
        isSaving={false}
        onClose={vi.fn()}
        onComment={onComment}
        onLoadComments={vi.fn().mockResolvedValue([])}
        onUpdate={onUpdate}
        task={task}
      />,
    );

    expect(screen.getByText("Owner: Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByLabelText("Status for Read API")).toHaveValue("in_progress");
    fireEvent.change(screen.getByLabelText("Comment"), { target: { value: "Asked the vendor" } });
    fireEvent.click(screen.getByRole("button", { name: "Add comment" }));
    expect(onComment).toHaveBeenCalledWith("task-1", "Asked the vendor");
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it("lets a lead set the owner without leaving the list", () => {
    const onUpdate = vi.fn();
    render(
      <WorkPanel
        canAssign
        canComment={false}
        canEditTitle
        isSaving={false}
        members={[
          {
            role: "contributor",
            user: { firstName: "Ada", lastName: "Lovelace" },
            userId: "user-2",
          },
          {
            role: "viewer",
            user: { firstName: "View", lastName: "Only" },
            userId: "user-9",
          },
        ]}
        onClose={vi.fn()}
        onComment={vi.fn()}
        onLoadComments={vi.fn()}
        onUpdate={onUpdate}
        task={task}
      />,
    );

    expect(screen.queryByRole("option", { name: "View Only" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Owner"), { target: { value: "user-2" } });
    expect(onUpdate).toHaveBeenCalledWith(task, { assigneeId: "user-2" });
    fireEvent.change(screen.getByLabelText("Priority for Read API"), { target: { value: "high" } });
    expect(onUpdate).toHaveBeenCalledWith(task, { priority: "high" });
    fireEvent.change(screen.getByLabelText("Status for Read API"), { target: { value: "done" } });
    expect(onUpdate).toHaveBeenCalledWith(task, { status: "done" });
  });

  it("blocks when a next step is already filled in", () => {
    const onUpdate = vi.fn();
    render(
      <WorkPanel
        canComment={false}
        canEditTitle
        isSaving={false}
        onClose={vi.fn()}
        onComment={vi.fn()}
        onLoadComments={vi.fn()}
        onUpdate={onUpdate}
        task={{ ...task, nextStep: "Ask the vendor" }}
      />,
    );

    fireEvent.change(screen.getByLabelText("Status for Read API"), { target: { value: "blocked" } });
    expect(onUpdate).toHaveBeenCalledWith(expect.objectContaining({ id: "task-1" }), {
      nextStep: "Ask the vendor",
      status: "blocked",
    });
  });

  it("asks for a next step before a task can be blocked", () => {
    const onUpdate = vi.fn();
    render(
      <WorkPanel
        canComment={false}
        canEditTitle
        isSaving={false}
        onClose={vi.fn()}
        onComment={vi.fn()}
        onLoadComments={vi.fn()}
        onUpdate={onUpdate}
        task={task}
      />,
    );

    fireEvent.change(screen.getByLabelText("Status for Read API"), { target: { value: "blocked" } });
    expect(onUpdate).not.toHaveBeenCalled();
    expect(screen.getByText("Add the next step before this can be blocked.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Next step for Read API"), { target: { value: "Wait for the vendor" } });
    fireEvent.blur(screen.getByLabelText("Next step for Read API"));
    expect(onUpdate).toHaveBeenCalledWith(task, { nextStep: "Wait for the vendor", status: "blocked" });
  });

  it("names the predecessor and the task this work is holding up", () => {
    const predecessor = {
      assignee: { firstName: "Grace", lastName: "Hopper" },
      id: "pred",
      status: "blocked",
      title: "Credentials",
    } as ApiTask;
    const successor = { id: "next", status: "todo", title: "Go live" } as ApiTask;
    render(
      <WorkPanel
        canComment={false}
        canEditTitle
        dependencies={[
          { id: "wait", predecessorTaskId: "pred", successorTaskId: "task-1" },
          { id: "hold", predecessorTaskId: "task-1", successorTaskId: "next" },
        ]}
        isSaving={false}
        onClose={vi.fn()}
        onComment={vi.fn()}
        onLoadComments={vi.fn()}
        onUpdate={vi.fn()}
        relatedTasks={[task, predecessor, successor]}
        task={task}
      />,
    );

    expect(screen.getByText("Waiting on Credentials · Blocked · Grace Hopper")).toBeInTheDocument();
    expect(screen.getByText("Holding up Go live · Unassigned")).toBeInTheDocument();
  });

  it("names the person who wrote a comment", async () => {
    render(
      <WorkPanel
        canComment
        canEditTitle
        isSaving={false}
        onClose={vi.fn()}
        onComment={vi.fn()}
        onLoadComments={vi.fn().mockResolvedValue([
          {
            id: "note-1",
            updateNotes: "Asked the vendor",
            updatedBy: { email: "grace@example.com", firstName: "Grace", lastName: "Hopper" },
            updatedOn: "2026-12-01T09:30:00.000Z",
          },
        ])}
        onUpdate={vi.fn()}
        task={task}
      />,
    );

    expect(await screen.findByText("Asked the vendor")).toBeInTheDocument();
    expect(screen.getByText(/Grace Hopper/)).toBeInTheDocument();
  });

  it("does not offer comments on a container", () => {
    render(
      <WorkPanel
        canComment={false}
        canEditTitle={false}
        isSaving={false}
        onClose={vi.fn()}
        onComment={vi.fn()}
        onLoadComments={vi.fn()}
        onUpdate={vi.fn()}
        task={{ ...task, taskKind: "summary", title: "Integration" }}
      />,
    );

    expect(screen.getByText("A container does not take comments.")).toBeInTheDocument();
    expect(screen.getByText("Priority: Medium")).toBeInTheDocument();
    expect(screen.queryByLabelText("Status for Integration")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add comment" })).not.toBeInTheDocument();
  });
});
