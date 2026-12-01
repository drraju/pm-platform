"use client";

import React, { useState } from "react";
import type { ApiProjectMember, ApiTask } from "@/features/projects";
import {
  containerProgress,
  countWork,
  isOverdueWork,
  isWorkContainer,
  storedWorkStatus,
  workStatusLabel,
  workStatusOptions,
} from "@/features/work/work-count";
import { OwnerSelect } from "@/components/work/owner-select";
import { PriorityMark } from "@/components/work/priority-mark";
import { PrioritySelect } from "@/components/work/priority-select";
import { tasksForOwner } from "@/features/work/owner-filter";
import { tasksForPriority } from "@/features/work/priority";
import { outlinePlan, planParentId } from "@/features/work/plan-outline";
import { OutlineMark, PlusIcon, TrashIcon } from "@/components/plan/outline-mark";
import {
  addChoices,
  isSubtask,
  outlineRoleLabel,
  outlineRoleOf,
  type OutlineRole,
} from "@/features/work/outline-role";

type PlanPatch = {
  assigneeId?: string | null;
  dueDate?: string | null;
  sequenceNumber?: number;
  startDate?: string | null;
  status?: ApiTask["status"];
};

type PlanMember = Pick<ApiProjectMember, "role" | "user" | "userId">;

export type PlanDependency = {
  id: string;
  predecessorTaskId: string;
  successorTaskId: string;
};

export function PlanOutline({
  canAdd,
  canDelete = false,
  canEditDates,
  canEditStatus,
  dependencies = [],
  isSaving,
  members,
  onAdd,
  onAddDependency,
  onDelete,
  onOpen,
  onReorder,
  onUpdate,
  tasks,
  today,
}: {
  canAdd: boolean;
  canDelete?: boolean;
  canEditDates: boolean;
  canEditStatus: (task: ApiTask) => boolean;
  dependencies?: PlanDependency[];
  isSaving: boolean;
  members?: PlanMember[];
  onAdd: (input: { outlineRole: OutlineRole; parentTaskId?: string; title: string }) => Promise<void>;
  onAddDependency?: (input: { predecessorTaskId: string; successorTaskId: string }) => Promise<void>;
  onDelete?: (taskId: string) => Promise<void>;
  onOpen?: (task: ApiTask) => void;
  onReorder: (draggedId: string, targetId: string) => Promise<void>;
  onUpdate: (task: ApiTask, patch: PlanPatch) => Promise<void>;
  tasks: ApiTask[];
  today: string;
}) {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [ownerId, setOwnerId] = useState("all");
  const [priorityId, setPriorityId] = useState("all");
  const [draft, setDraft] = useState<{ outlineRole: OutlineRole; parentTaskId: string | null } | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ApiTask | null>(null);
  const [deleteMessage, setDeleteMessage] = useState<string | null>(null);
  const visibleTasks = tasksForPriority(tasksForOwner(tasks, ownerId), priorityId);
  const rows = outlinePlan(visibleTasks).filter(({ task }) => !hasCollapsedAncestor(task, tasks, collapsed));
  const containers = visibleTasks.filter((task) => isWorkContainer(task, tasks)).length;
  const work = countWork(visibleTasks, today);
  const containerWord = containers === 1 ? "container" : "containers";
  const summary = `${work.line} · ${containers} ${containerWord}`;
  const assignable = (members ?? []).filter((member) => member.role !== "viewer");

  function beginAdd(parentId: string | null, outlineRole: OutlineRole) {
    if (parentId) {
      setCollapsed((current) => {
        if (!current.has(parentId)) return current;
        const next = new Set(current);
        next.delete(parentId);
        return next;
      });
    }
    setDraft({ outlineRole, parentTaskId: parentId });
  }

  const draftAfter = draft?.parentTaskId ? lastDescendantIndex(rows, tasks, draft.parentTaskId) : -1;

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <OwnerSelect onChange={setOwnerId} tasks={tasks} value={ownerId} />
        <PrioritySelect onChange={setPriorityId} value={priorityId} />
      </div>
    <section className="rounded-lg border border-slate-200 bg-white">
      <table className="w-full table-fixed border-collapse text-sm">
        <colgroup>
          <col className="w-8" />
          <col />
          <col className="w-24" />
          <col className="w-40" />
          <col className="w-40" />
          <col className="w-36" />
          <col className="w-28" />
          <col className="w-44" />
        </colgroup>
        <thead>
          <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500">
            <th className="px-2 py-2"><span className="sr-only">Order</span></th>
            <th className="px-2 py-2 font-medium">Title</th>
            <th className="px-1 py-2"><span className="sr-only">Actions</span></th>
            <th className="px-2 py-2 font-medium">Owner</th>
            <th className="px-2 py-2 font-medium">Start</th>
            <th className="px-2 py-2 font-medium">Finish</th>
            <th className="px-2 py-2 font-medium">Status</th>
            <th className="px-2 py-2 font-medium">Depends on</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td className="px-3 py-8 text-sm text-slate-600" colSpan={8}>
                {tasks.length > 0
                  ? "Nothing matches this filter."
                  : canAdd
                    ? "Nothing is on this plan yet. Name the first phase."
                    : "This project has no work items yet."}
                {canAdd && tasks.length === 0 ? <AddRow isSaving={isSaving} label="Phase" onAdd={(title) => onAdd({ outlineRole: "phase", title })} /> : null}
              </td>
            </tr>
          ) : (
            rows.map(({ depth, task }, index) => {
              const container = isWorkContainer(task, tasks);
              return (
                <React.Fragment key={task.id}>
                  <PlanRow
                    assignable={assignable}
                    canAdd={canAdd}
                    canEditDates={canEditDates}
                    canEditStatus={canEditStatus(task)}
                    collapsed={collapsed.has(task.id)}
                    depth={depth}
                    dragOver={dragOverId === task.id}
                    isContainer={container}
                    isSaving={isSaving}
                    dependencies={dependencies.filter((item) => item.successorTaskId === task.id)}
                    onAddDependency={onAddDependency}
                    canDelete={canDelete}
                    onBeginAdd={(outlineRole) => beginAdd(task.id, outlineRole)}
                    onDelete={() => {
                      if (tasks.some((item) => item.parentTaskId === task.id)) {
                        setPendingDelete(null);
                        setDeleteMessage("Move or delete the rows inside it first.");
                        return;
                      }
                      setDeleteMessage(null);
                      setPendingDelete(task);
                    }}
                    onOpen={onOpen}
                    onReorder={onReorder}
                    onToggle={() =>
                      setCollapsed((current) => {
                        const next = new Set(current);
                        if (next.has(task.id)) next.delete(task.id);
                        else next.add(task.id);
                        return next;
                      })
                    }
                    onUpdate={onUpdate}
                    overdue={isOverdueWork(task, tasks, today)}
                    progress={container ? containerProgress(task.id, tasks) : null}
                    setDragOverId={setDragOverId}
                    task={task}
                    tasks={tasks}
                  />
                  {draft?.parentTaskId && index + 1 === draftAfter ? (
                    <DraftRow
                      depth={depthOf(tasks, draft.parentTaskId) + 1}
                      isSaving={isSaving}
                      label={draftLabel(draft.outlineRole, draft.parentTaskId, tasks)}
                      mark={
                        <OutlineMark
                          role={draft.outlineRole}
                          subtask={draftIsSubtask(draft.parentTaskId, tasks)}
                        />
                      }
                      onCancel={() => setDraft(null)}
                      onSave={async (title) => {
                        await onAdd({ outlineRole: draft.outlineRole, parentTaskId: draft.parentTaskId ?? undefined, title });
                        setDraft(null);
                      }}
                    />
                  ) : null}
                </React.Fragment>
              );
            })
          )}
          {rows.length > 0 && canAdd ? (
            <tr className="border-t border-slate-100">
              <td />
              <td className="px-2" colSpan={7}>
                <AddRow isSaving={isSaving} label="Phase" onAdd={(title) => onAdd({ outlineRole: "phase", title })} />
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
      <p className="border-t border-slate-200 px-3 py-2 text-xs text-slate-500">{summary}</p>
      {deleteMessage ? (
        <p className="px-3 pb-2 text-xs text-amber-800" role="alert">{deleteMessage}</p>
      ) : null}
      {pendingDelete ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4" role="presentation">
          <div aria-labelledby="delete-plan-task-title" aria-modal="true" className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl" role="dialog">
            <h2 className="text-base font-semibold text-slate-950" id="delete-plan-task-title">Delete task</h2>
            <p className="mt-2 text-sm text-slate-600">Delete &ldquo;{pendingDelete.title}&rdquo; from this plan?</p>
            <div className="mt-4 flex justify-end gap-2">
              <button className="rounded-md border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-700" onClick={() => setPendingDelete(null)} type="button">
                Cancel
              </button>
              <button
                className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
                disabled={isSaving}
                onClick={() => {
                  const taskId = pendingDelete.id;
                  setPendingDelete(null);
                  void onDelete?.(taskId);
                }}
                type="button"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
    </section>
  );
}

function PlanRow({
  assignable,
  canAdd,
  canDelete,
  canEditDates,
  canEditStatus,
  dependencies,
  collapsed,
  depth,
  dragOver,
  isContainer,
  isSaving,
  onAddDependency,
  onBeginAdd,
  onDelete,
  onOpen,
  onReorder,
  onToggle,
  onUpdate,
  overdue,
  progress,
  setDragOverId,
  task,
  tasks,
}: {
  assignable: PlanMember[];
  canAdd: boolean;
  canDelete: boolean;
  canEditDates: boolean;
  canEditStatus: boolean;
  dependencies: PlanDependency[];
  collapsed: boolean;
  depth: number;
  dragOver: boolean;
  isContainer: boolean;
  isSaving: boolean;
  onAddDependency?: (input: { predecessorTaskId: string; successorTaskId: string }) => void | Promise<void>;
  onBeginAdd: (outlineRole: OutlineRole) => void;
  onDelete: () => void;
  onOpen?: (task: ApiTask) => void;
  onReorder: (draggedId: string, targetId: string) => Promise<void>;
  onToggle: () => void;
  onUpdate: (task: ApiTask, patch: PlanPatch) => Promise<void>;
  overdue: boolean;
  progress: { done: number; total: number } | null;
  setDragOverId: (id: string | null) => void;
  task: ApiTask;
  tasks: ApiTask[];
}) {
  const done = storedWorkStatus(task.status) === "done";
  const role = outlineRoleOf(task);
  const subtask = isSubtask(task, tasks);
  const structural = role !== "work";
  const choices = addChoices(role, subtask);
  const rolledStart = task.phaseStartDate ?? task.startDate;
  const rolledFinish = task.phaseEndDate ?? task.dueDate;

  return (
    <tr
      className={`border-t border-slate-100 ${isContainer ? "bg-slate-50" : "bg-white"} ${dragOver ? "bg-teal-50" : ""}`}
      onDragOver={(event) => {
        if (!canEditDates) return;
        event.preventDefault();
        setDragOverId(task.id);
      }}
      onDragLeave={() => setDragOverId(null)}
      onDrop={(event) => {
        if (!canEditDates) return;
        event.preventDefault();
        setDragOverId(null);
        const draggedId = event.dataTransfer.getData("text/plain");
        if (draggedId) void onReorder(draggedId, task.id);
      }}
    >
      <td className="px-1 py-1.5 align-middle">
        {canEditDates ? (
          <button
            aria-label={`Move ${task.title}`}
            className="cursor-grab text-slate-300"
            draggable={!isSaving}
            onDragStart={(event) => {
              event.dataTransfer.setData("text/plain", task.id);
              event.dataTransfer.effectAllowed = "move";
            }}
            type="button"
          >
            <GripIcon />
          </button>
        ) : null}
      </td>
      <td className="px-2 py-1.5 align-middle">
        <div className="flex min-w-0 items-center gap-1.5" style={{ paddingLeft: depth * 16 }}>
          {isContainer ? (
            <button
              aria-expanded={!collapsed}
              aria-label={`${collapsed ? "Show" : "Hide"} ${task.title}`}
              className="grid size-5 shrink-0 place-items-center rounded text-slate-500 hover:bg-white"
              onClick={onToggle}
              type="button"
            >
              <ChevronIcon collapsed={collapsed} />
            </button>
          ) : (
            <span className="size-5 shrink-0" />
          )}
          <OutlineMark role={role} subtask={subtask} />
          {onOpen ? (
            <button
              className={`min-w-0 flex-1 truncate text-left ${isContainer ? "font-semibold text-slate-950" : done ? "text-slate-400 line-through" : "text-slate-800"}`}
              onClick={() => onOpen(task)}
              type="button"
            >
              {task.title}
            </button>
          ) : (
            <p className={`min-w-0 flex-1 truncate ${isContainer ? "font-semibold text-slate-950" : done ? "text-slate-400 line-through" : "text-slate-800"}`}>
              {task.title}
            </p>
          )}
          {isContainer ? null : <PriorityMark priority={task.priority} />}
        </div>
      </td>
      <td className="px-1 py-1.5 align-middle">
        <div className="flex items-center gap-0.5">
          {canAdd && choices.length > 0 ? (
            <AddChoice choices={choices} onBeginAdd={onBeginAdd} title={task.title} />
          ) : null}
          {canDelete ? (
            <button
              aria-label={`Delete ${task.title}`}
              className="grid size-6 place-items-center rounded text-rose-700 hover:bg-white disabled:opacity-50"
              disabled={isSaving}
              onClick={onDelete}
              title="Delete"
              type="button"
            >
              <TrashIcon />
            </button>
          ) : null}
        </div>
      </td>
      <td className="px-2 py-1.5 align-middle">
        {structural ? (
          <span className="text-slate-400">—</span>
        ) : canEditDates ? (
          <OwnerMenu
            assignable={assignable}
            disabled={isSaving}
            onChange={(assigneeId) => void onUpdate(task, { assigneeId })}
            person={task.assignee}
            title={task.title}
          />
        ) : (
          <span className="block truncate text-slate-700">{personName(task.assignee)}</span>
        )}
      </td>
      <td className="px-2 py-1.5 align-middle">
        {role === "gate" || structural ? (
          <span className="text-slate-500">{dateText(role === "gate" ? task.dueDate ?? task.startDate : rolledStart)}</span>
        ) : (
          <DateCell
            canEdit={canEditDates}
            isSaving={isSaving}
            label={`Start for ${task.title}`}
            onChange={(value) => void onUpdate(task, { startDate: value })}
            value={task.startDate}
          />
        )}
      </td>
      <td className="px-2 py-1.5 align-middle">
        {structural && role !== "gate" ? (
          <span className="text-slate-500">{dateText(rolledFinish)}</span>
        ) : (
          <DateCell
            canEdit={canEditDates}
            isSaving={isSaving}
            label={`Finish for ${task.title}`}
            onChange={(value) => void onUpdate(task, role === "gate" ? { dueDate: value, startDate: value } : { dueDate: value })}
            overdue={overdue}
            value={task.dueDate}
          />
        )}
      </td>
      <td className="px-2 py-1.5 align-middle">
        {role === "gate" ? (
          <span className="text-slate-400">—</span>
        ) : isContainer ? (
          <span className="tabular-nums text-slate-500" title="Completed work over work in this container">
            {progress ? `${progress.done}/${progress.total}` : ""}
          </span>
        ) : canEditStatus ? (
          <StatusMenu
            disabled={isSaving}
            onChange={(status) => void onUpdate(task, { status })}
            status={task.status}
            title={task.title}
          />
        ) : (
          <StatusMark status={task.status} />
        )}
      </td>
      <td className="px-2 py-1.5 align-middle">
        <DependsOn
          canAdd={canAdd && (role === "work" || role === "gate")}
          dependencies={dependencies}
          isSaving={isSaving}
          onAdd={onAddDependency}
          task={task}
          tasks={tasks}
        />
      </td>
    </tr>
  );
}

function DependsOn({
  canAdd,
  dependencies,
  isSaving,
  onAdd,
  task,
  tasks,
}: {
  canAdd: boolean;
  dependencies: PlanDependency[];
  isSaving: boolean;
  onAdd?: (input: { predecessorTaskId: string; successorTaskId: string }) => void | Promise<void>;
  task: ApiTask;
  tasks: ApiTask[];
}) {
  const [predecessorId, setPredecessorId] = useState("");
  const linked = new Set(dependencies.map((item) => item.predecessorTaskId));
  const choices = tasks.filter(
    (item) => item.id !== task.id && !isWorkContainer(item, tasks) && !linked.has(item.id),
  );
  if (dependencies.length === 0 && (!canAdd || !onAdd || choices.length === 0)) {
    return null;
  }
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1">
      {dependencies.map((dependency) => {
        const name = tasks.find((item) => item.id === dependency.predecessorTaskId)?.title ?? "Task";
        return (
          <span className="max-w-full truncate rounded bg-sky-100 px-1.5 text-xs text-sky-900" key={dependency.id}>
            {name}
          </span>
        );
      })}
      {canAdd && onAdd && choices.length > 0 ? (
        <select
          aria-label={`Depends on for ${task.title}`}
          className="max-w-full rounded border border-slate-300 bg-white px-1 py-1 text-xs"
          disabled={isSaving}
          onChange={(event) => {
            const predecessorTaskId = event.target.value;
            setPredecessorId("");
            if (predecessorTaskId) void onAdd({ predecessorTaskId, successorTaskId: task.id });
          }}
          value={predecessorId}
        >
          <option value="">Add dependency</option>
          {choices.map((choice) => (
            <option key={choice.id} value={choice.id}>
              {choice.title}
            </option>
          ))}
        </select>
      ) : null}
    </div>
  );
}

function OwnerMenu({
  assignable,
  disabled,
  onChange,
  person,
  title,
}: {
  assignable: PlanMember[];
  disabled: boolean;
  onChange: (assigneeId: string | null) => void;
  person?: ApiTask["assignee"];
  title: string;
}) {
  const [open, setOpen] = useState(false);
  const name = personName(person);

  return (
    <div className="relative">
      <button
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`Owner for ${title}`}
        className={`block w-full truncate rounded border border-slate-200 bg-white px-2 py-1 text-left text-sm hover:border-slate-400 ${
          person ? "text-slate-800" : "text-slate-500"
        }`}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        {person ? name : "Assign"}
      </button>
      {open ? (
        <ul className="absolute left-0 z-20 mt-1 w-56 rounded-md border border-slate-200 bg-white py-1 shadow-lg" role="listbox">
          <li>
            <button aria-selected={!person} className="block w-full px-3 py-1.5 text-left text-sm text-slate-600 hover:bg-slate-50" onClick={() => { setOpen(false); onChange(null); }} role="option" type="button">
              Unassigned
            </button>
          </li>
          {assignable.length === 0 ? (
            <li className="px-3 py-1.5 text-sm text-slate-500">No members on this project yet.</li>
          ) : (
            assignable.map((member) => (
              <li key={member.userId}>
                <button
                  aria-selected={person?.id === member.userId}
                  className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-sm hover:bg-slate-50"
                  onClick={() => { setOpen(false); onChange(member.userId); }}
                  role="option"
                  type="button"
                >
                  <span className="truncate">{personName(member.user)}</span>
                  <span className="shrink-0 text-xs text-slate-400">{membershipLabel(member.role)}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}

function DraftRow({
  depth,
  isSaving,
  label,
  mark,
  onCancel,
  onSave,
}: {
  depth: number;
  isSaving: boolean;
  label: string;
  mark: React.ReactNode;
  onCancel: () => void;
  onSave: (title: string) => Promise<void>;
}) {
  const [title, setTitle] = useState("");

  return (
    <tr className="border-t border-slate-100 bg-teal-50/40">
      <td />
      <td className="px-2 py-1.5" colSpan={7}>
        <form
          className="flex items-center gap-2"
          style={{ paddingLeft: depth * 16 }}
          onSubmit={(event) => {
            event.preventDefault();
            if (!title.trim()) return;
            void onSave(title.trim());
          }}
        >
          {mark}
          <input
            aria-label={`${label} title`}
            className="min-w-0 flex-1 rounded border border-slate-300 px-2 py-1 text-sm"
            onChange={(event) => setTitle(event.target.value)}
            placeholder={`${label} title`}
            value={title}
          />
          <button
            aria-label={`Add ${label.toLowerCase()}`}
            className="grid size-7 place-items-center rounded text-teal-800 disabled:opacity-40"
            disabled={isSaving || !title.trim()}
            title={`Add ${label.toLowerCase()}`}
            type="submit"
          >
            <PlusIcon />
          </button>
          <button className="text-sm text-slate-500" onClick={onCancel} type="button">
            Cancel
          </button>
        </form>
      </td>
    </tr>
  );
}

function StatusMenu({
  disabled,
  onChange,
  status,
  title,
}: {
  disabled: boolean;
  onChange: (status: ApiTask["status"]) => void;
  status?: string | null;
  title: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`Status for ${title}`}
        className="rounded-full px-1 py-0.5 hover:bg-slate-100 disabled:opacity-50"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <StatusMark status={status} />
      </button>
      {open ? (
        <ul className="absolute right-0 z-20 mt-1 w-36 rounded-md border border-slate-200 bg-white py-1 shadow-lg" role="listbox">
          {workStatusOptions.map((option) => (
            <li key={option.value}>
              <button
                aria-selected={storedWorkStatus(status) === option.value}
                className="flex w-full px-2 py-1.5 text-left hover:bg-slate-50"
                onClick={() => {
                  setOpen(false);
                  onChange(option.value as ApiTask["status"]);
                }}
                role="option"
                type="button"
              >
                <StatusMark status={option.value} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function StatusMark({ status }: { status?: string | null }) {
  const stored = storedWorkStatus(status);
  const dot =
    stored === "blocked" ? "bg-amber-500" : stored === "in_progress" ? "bg-teal-600" : stored === "done" ? "bg-slate-300" : "border border-slate-300 bg-white";
  const text = stored === "blocked" ? "text-amber-800" : stored === "in_progress" ? "text-teal-800" : stored === "done" ? "text-slate-400" : "text-slate-600";

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${text}`}>
      <span aria-hidden="true" className={`size-1.5 rounded-full ${dot}`} />
      {workStatusLabel(stored)}
    </span>
  );
}

function DateCell({
  canEdit,
  isSaving,
  label,
  onChange,
  overdue = false,
  value,
}: {
  canEdit: boolean;
  isSaving: boolean;
  label: string;
  onChange: (value: string | null) => void;
  overdue?: boolean;
  value?: string | null;
}) {
  const shown = value?.slice(0, 10) ?? "";
  if (!canEdit) {
    return (
      <span className={`block truncate ${overdue ? "font-medium text-red-700" : "text-slate-700"}`}>
        {formatPlanDate(shown) || "—"}
        {overdue ? <span className="ml-1 text-[10px] uppercase tracking-wide">Overdue</span> : null}
      </span>
    );
  }

  return (
    <div className="min-w-0 max-w-full">
      <input
        aria-label={label}
        className={`box-border w-full min-w-0 max-w-full rounded border bg-white px-1.5 py-1 text-xs ${
          overdue ? "border-red-300 text-red-700" : "border-slate-200 text-slate-800"
        }`}
        disabled={isSaving}
        onChange={(event) => onChange(event.target.value || null)}
        type="date"
        value={shown}
      />
      {overdue ? <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-wide text-red-700">Overdue</span> : null}
    </div>
  );
}

function AddRow({
  isSaving,
  label,
  onAdd,
}: {
  isSaving: boolean;
  label: string;
  onAdd: (title: string) => Promise<void>;
}) {
  const [title, setTitle] = useState("");

  return (
    <form
      className="flex items-center gap-2 py-1"
      onSubmit={(event) => {
        event.preventDefault();
        if (!title.trim()) return;
        void onAdd(title.trim()).then(() => setTitle(""));
      }}
    >
      <OutlineMark role="phase" />
      <input
        aria-label={`${label} title`}
        className="min-w-0 flex-1 rounded border border-slate-200 px-2 py-1 text-sm"
        onChange={(event) => setTitle(event.target.value)}
        placeholder={`${label} name`}
        value={title}
      />
      <button
        aria-label={`Add ${label.toLowerCase()}`}
        className="grid size-7 place-items-center rounded-md text-teal-800 disabled:opacity-40"
        disabled={isSaving || !title.trim()}
        title={`Add ${label.toLowerCase()}`}
        type="submit"
      >
        <PlusIcon />
      </button>
    </form>
  );
}

function AddChoice({
  choices,
  onBeginAdd,
  title,
}: {
  choices: Array<{ label: string; role: OutlineRole }>;
  onBeginAdd: (outlineRole: OutlineRole) => void;
  title: string;
}) {
  const [open, setOpen] = useState(false);
  if (choices.length === 1) {
    const choice = choices[0];
    const name = `Add ${choice.label.toLowerCase()} under ${title}`;
    return (
      <button
        aria-label={name}
        className="grid size-6 place-items-center rounded text-teal-800 hover:bg-white"
        onClick={() => onBeginAdd(choice.role)}
        title={name}
        type="button"
      >
        <PlusIcon />
      </button>
    );
  }

  return (
    <div className="relative">
      <button
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Add under ${title}`}
        className="grid size-6 place-items-center rounded text-teal-800 hover:bg-white"
        onClick={() => setOpen((current) => !current)}
        title="Add"
        type="button"
      >
        <PlusIcon />
      </button>
      {open ? (
        <ul className="absolute left-0 z-20 mt-1 w-40 rounded-md border border-slate-200 bg-white py-1 shadow-lg" role="menu">
          {choices.map((choice) => (
            <li key={choice.role}>
              <button
                className="flex w-full items-center gap-2 px-2 py-1.5 text-left text-sm text-slate-800 hover:bg-slate-50"
                onClick={() => {
                  setOpen(false);
                  onBeginAdd(choice.role);
                }}
                role="menuitem"
                type="button"
              >
                <span aria-hidden="true">
                  <OutlineMark role={choice.role} />
                </span>
                {choice.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function draftLabel(role: OutlineRole, parentTaskId: string, tasks: readonly ApiTask[]) {
  return outlineRoleLabel(role, draftIsSubtask(parentTaskId, tasks));
}

function draftIsSubtask(parentTaskId: string, tasks: readonly ApiTask[]) {
  const parent = tasks.find((task) => task.id === parentTaskId);
  return Boolean(parent && outlineRoleOf(parent) === "work");
}

function dateText(value?: string | null) {
  return value ? value.slice(0, 10) : "—";
}

function GripIcon() {
  return (
    <svg aria-hidden="true" className="size-3.5" fill="currentColor" viewBox="0 0 16 16">
      <circle cx="5" cy="4" r="1.1" />
      <circle cx="11" cy="4" r="1.1" />
      <circle cx="5" cy="8" r="1.1" />
      <circle cx="11" cy="8" r="1.1" />
      <circle cx="5" cy="12" r="1.1" />
      <circle cx="11" cy="12" r="1.1" />
    </svg>
  );
}

function ChevronIcon({ collapsed }: { collapsed: boolean }) {
  return (
    <svg aria-hidden="true" className={`size-3.5 ${collapsed ? "-rotate-90" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 16 16">
      <path d="M4 6l4 4 4-4" />
    </svg>
  );
}

function lastDescendantIndex(rows: Array<{ task: ApiTask }>, tasks: readonly ApiTask[], parentId: string) {
  let last = rows.findIndex((row) => row.task.id === parentId);
  rows.forEach((row, index) => {
    if (isDescendant(row.task, parentId, tasks)) last = index;
  });
  return last + 1;
}

function isDescendant(task: ApiTask, ancestorId: string, tasks: readonly ApiTask[]) {
  let parentId = planParentId(task, tasks);
  const seen = new Set<string>();
  while (parentId && !seen.has(parentId)) {
    if (parentId === ancestorId) return true;
    seen.add(parentId);
    const parent = tasks.find((item) => item.id === parentId);
    parentId = parent ? planParentId(parent, tasks) : null;
  }
  return false;
}

function depthOf(tasks: readonly ApiTask[], taskId: string) {
  const task = tasks.find((item) => item.id === taskId);
  if (!task) return 0;
  let depth = 0;
  let parentId = planParentId(task, tasks);
  const seen = new Set<string>();
  while (parentId && !seen.has(parentId)) {
    depth += 1;
    seen.add(parentId);
    const parent = tasks.find((item) => item.id === parentId);
    parentId = parent ? planParentId(parent, tasks) : null;
  }
  return depth;
}

function hasCollapsedAncestor(task: ApiTask, tasks: readonly ApiTask[], collapsed: ReadonlySet<string>) {
  let parentId = planParentId(task, tasks);
  const seen = new Set<string>();
  while (parentId && !seen.has(parentId)) {
    if (collapsed.has(parentId)) return true;
    seen.add(parentId);
    const parent = tasks.find((item) => item.id === parentId);
    parentId = parent ? planParentId(parent, tasks) : null;
  }
  return false;
}

function formatPlanDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function membershipLabel(role: string) {
  if (role === "owner" || role === "manager") return "Lead";
  if (role === "contributor") return "Contributor";
  if (role === "viewer") return "Viewer";
  return role;
}

function personName(person?: { email?: string; firstName?: string; lastName?: string } | null) {
  const name = [person?.firstName, person?.lastName].filter(Boolean).join(" ").trim();
  return name || person?.email || "Unassigned";
}
