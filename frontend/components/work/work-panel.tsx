"use client";

import React, { useEffect, useState } from "react";
import type { ApiTask, ApiTaskExecutionUpdate } from "@/features/projects";
import { HoldingNotes, WaitingNotes } from "@/components/today/today-project-board";
import { personLabel as personName } from "@/features/work/owner-filter";
import { outlineRoleOf } from "@/features/work/outline-role";
import { priorityLabel, priorityOptions, storedPriority } from "@/features/work/priority";
import { holdingLines, waitingLines, type WaitingDependency } from "@/features/work/waiting-on";
import { storedWorkStatus, todayDate, workStatusLabel, workStatusOptions } from "@/features/work/work-count";

type WorkMember = {
  role?: string;
  user?: { firstName?: string | null; lastName?: string | null } | null;
  userId: string;
};

type WorkPatch = {
  assigneeId?: string | null;
  dueDate?: string | null;
  nextStep?: string | null;
  priority?: string;
  status?: ApiTask["status"];
  title?: string;
};

type WorkPanelProps = {
  canAssign?: boolean;
  canComment: boolean;
  canEditDates?: boolean;
  canEditStatus?: boolean;
  canEditTitle: boolean;
  dependencies?: WaitingDependency[];
  isSaving: boolean;
  members?: WorkMember[];
  relatedTasks?: ApiTask[];
  onClose: () => void;
  onComment: (taskId: string, body: string) => Promise<void>;
  onLoadComments: (taskId: string) => Promise<ApiTaskExecutionUpdate[]>;
  onUpdate: (task: ApiTask, patch: WorkPatch) => Promise<void>;
  task: ApiTask;
};

function commentHeading(update: ApiTaskExecutionUpdate) {
  const author = personName(update.updatedBy, "");
  const when = update.updatedOn ? commentWhen(update.updatedOn) : "";
  return [author, when].filter(Boolean).join(" · ");
}

function commentWhen(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, { day: "numeric", hour: "numeric", minute: "2-digit", month: "short" });
}

function currentNextStep(task: ApiTask) {
  return task.nextStep || task.latestExecutionUpdate?.nextStep || "";
}

export function WorkPanel({
  canAssign = false,
  canComment,
  canEditDates,
  canEditStatus,
  canEditTitle,
  dependencies = [],
  isSaving,
  members = [],
  relatedTasks = [],
  onClose,
  onComment,
  onLoadComments,
  onUpdate,
  task,
}: WorkPanelProps) {
  const editDates = canEditDates ?? canEditTitle;
  const editStatus = canEditStatus ?? canEditTitle;
  const folder = outlineRoleOf(task) !== "work";
  const [title, setTitle] = useState(task.title);
  const [status, setStatus] = useState(storedWorkStatus(task.status));
  const [dueDate, setDueDate] = useState(task.dueDate?.slice(0, 10) ?? "");
  const [nextStep, setNextStep] = useState(currentNextStep(task));
  const [blockError, setBlockError] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [comments, setComments] = useState<ApiTaskExecutionUpdate[] | null>(null);
  const [commentError, setCommentError] = useState<string | null>(null);
  const assignable = members.filter((member) => member.role !== "viewer");
  const savedStatus = storedWorkStatus(task.status);
  const savedDue = task.dueDate?.slice(0, 10) ?? "";
  const savedNext = currentNextStep(task);

  useEffect(() => {
    setTitle(task.title);
    setStatus(savedStatus);
    setDueDate(savedDue);
    setNextStep(savedNext);
    setBlockError(null);
    setComment("");
    setCommentError(null);
  }, [savedDue, savedNext, savedStatus, task.id, task.title]);

  useEffect(() => {
    if (!canComment) {
      setComments([]);
      return;
    }
    let mounted = true;
    setComments(null);
    onLoadComments(task.id)
      .then((updates) => {
        if (mounted) setComments(updates.filter((update) => update.updateNotes?.trim()));
      })
      .catch(() => {
        if (mounted) setComments([]);
      });
    return () => {
      mounted = false;
    };
  }, [canComment, onLoadComments, task.id]);

  return (
    <aside className="fixed inset-y-0 right-0 z-30 flex w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-xl">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <h2 className="text-sm font-semibold text-slate-950">Work</h2>
        <button className="text-sm font-medium text-slate-600" onClick={onClose} type="button">
          Close
        </button>
      </div>
      <div className="space-y-4 overflow-y-auto px-4 py-4">
        <label className="block text-sm font-medium text-slate-700">
          Title
          <input
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            disabled={!canEditTitle || isSaving}
            onBlur={() => {
              if (title.trim() && title !== task.title) void onUpdate(task, { title });
            }}
            onChange={(event) => setTitle(event.target.value)}
            value={title}
          />
        </label>
        {task.project?.name ? (
          <p className="text-sm text-slate-600">{task.project.name}</p>
        ) : null}
        {canAssign && assignable.length > 0 ? (
          <label className="block text-sm font-medium text-slate-700">
            Owner
            <select
              aria-label="Owner"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              disabled={isSaving}
              onChange={(event) =>
                void onUpdate(task, { assigneeId: event.target.value || null })
              }
              value={task.assigneeId ?? ""}
            >
              <option value="">Unassigned</option>
              {assignable.map((member) => (
                <option key={member.userId} value={member.userId}>
                  {personName(member.user)}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="text-sm text-slate-600">Owner: {personName(task.assignee)}</p>
        )}
        {canEditTitle ? (
          <label className="block text-sm font-medium text-slate-700">
            Priority
            <select
              aria-label={`Priority for ${task.title}`}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              disabled={isSaving}
              onChange={(event) => void onUpdate(task, { priority: event.target.value })}
              value={storedPriority(task.priority)}
            >
              {priorityOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="text-sm text-slate-600">Priority: {priorityLabel(task.priority)}</p>
        )}
        {folder ? null : editStatus ? (
          <label className="block text-sm font-medium text-slate-700">
            Status
            <select
              aria-label={`Status for ${task.title}`}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              disabled={isSaving}
              onChange={(event) => {
                const next = storedWorkStatus(event.target.value);
                setStatus(next);
                if (next === "blocked" && !nextStep.trim()) {
                  setBlockError("Add the next step before this can be blocked.");
                  return;
                }
                setBlockError(null);
                if (next !== savedStatus) {
                  void onUpdate(
                    task,
                    next === "blocked" ? { nextStep: nextStep.trim(), status: next } : { status: next },
                  );
                }
              }}
              value={status}
            >
              {workStatusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="text-sm text-slate-600">Status: {workStatusLabel(task.status)}</p>
        )}
        {folder ? null : editDates ? (
          <label className="block text-sm font-medium text-slate-700">
            Due
            <input
              aria-label={`Due date for ${task.title}`}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              disabled={isSaving}
              onChange={(event) => {
                const next = event.target.value;
                setDueDate(next);
                if (next !== (task.dueDate?.slice(0, 10) ?? "")) {
                  void onUpdate(task, { dueDate: next || null });
                }
              }}
              type="date"
              value={dueDate}
            />
          </label>
        ) : (
          <p className="text-sm text-slate-600">Due: {task.dueDate?.slice(0, 10) || "No finish"}</p>
        )}
        {folder ? null : editStatus ? (
          <label className="block text-sm font-medium text-slate-700">
            Next step
            <input
              aria-label={`Next step for ${task.title}`}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              disabled={isSaving}
              onBlur={() => {
                const next = nextStep.trim();
                if (status === "blocked" && storedWorkStatus(task.status) !== "blocked") {
                  if (!next) return;
                  setBlockError(null);
                  void onUpdate(task, { nextStep: next, status: "blocked" });
                  return;
                }
                if (next !== currentNextStep(task)) {
                  void onUpdate(task, { nextStep: next });
                }
              }}
              onChange={(event) => setNextStep(event.target.value)}
              placeholder="What is left"
              value={nextStep}
            />
          </label>
        ) : currentNextStep(task) ? (
          <p className="text-sm text-slate-600">Next step: {currentNextStep(task)}</p>
        ) : null}
        {blockError ? <p className="text-sm text-amber-800">{blockError}</p> : null}
        <WaitingNotes lines={waitingLines(task.id, dependencies, relatedTasks, todayDate())} />
        <HoldingNotes lines={holdingLines(task.id, dependencies, relatedTasks)} />
        {canComment ? (
          <form
            className="space-y-2"
            onSubmit={(event) => {
              event.preventDefault();
              const note = comment.trim();
              if (!note) return;
              void onComment(task.id, note)
                .then(() => onLoadComments(task.id))
                .then((updates) => {
                  setComments(updates.filter((update) => update.updateNotes?.trim()));
                  setComment("");
                  setCommentError(null);
                })
                .catch((requestError: unknown) => {
                  setCommentError(
                    requestError instanceof Error ? requestError.message : "Unable to save the comment",
                  );
                });
            }}
          >
            <label className="block text-sm font-medium text-slate-700">
              Comment
              <textarea
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                onChange={(event) => setComment(event.target.value)}
                rows={3}
                value={comment}
              />
            </label>
            {commentError ? <p className="text-sm text-red-700">{commentError}</p> : null}
            <button
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-800"
              disabled={isSaving || !comment.trim()}
              type="submit"
            >
              Add comment
            </button>
          </form>
        ) : (
          <p className="text-sm text-slate-600">
            {task.taskKind === "summary" ? "A container does not take comments." : "Comments stay with the delivery team."}
          </p>
        )}
        {canComment ? (
          <ul className="space-y-2">
            {(comments ?? []).map((update) => (
              <li className="rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-800" key={update.id}>
                {commentHeading(update) ? (
                  <p className="mb-1 text-xs text-slate-500">{commentHeading(update)}</p>
                ) : null}
                {update.updateNotes}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </aside>
  );
}
