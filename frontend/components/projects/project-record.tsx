"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { ApiProjectDetails } from "@/features/projects";
import { attentionItems, attentionLabel } from "@/features/work/attention";
import { milestoneDate, nextMilestone } from "@/features/work/outline-role";
import { countWork, todayDate } from "@/features/work/work-count";

const statusLabels: Record<string, string> = {
  active: "Active",
  done: "Done",
  paused: "Paused",
  planned: "Planned",
};

const editableStatuses = ["planned", "active", "paused", "done"] as const;

export function ProjectRecord({
  canEdit = false,
  commitments,
  isSaving = false,
  onSave,
  project,
  slack,
}: {
  canEdit?: boolean;
  commitments?: React.ReactNode;
  isSaving?: boolean;
  onSave?: (input: {
    description: string;
    status: string;
    targetEndDate: string | null;
  }) => Promise<void>;
  project: ApiProjectDetails;
  slack?: React.ReactNode;
}) {
  const lead = project.members?.find((member) => member.role === "owner" || member.role === "manager");
  const leadUser = lead?.user ?? project.owner;
  const leadName = [leadUser?.firstName, leadUser?.lastName].filter(Boolean).join(" ").trim() || leadUser?.email || "Unassigned";
  const today = todayDate();
  const work = countWork(project.tasks ?? [], today);
  const attention = attentionItems(project.tasks ?? [], today);
  const milestone = nextMilestone(project.tasks ?? []);
  const milestoneWhen = milestone ? milestoneDate(milestone) : null;
  const [summary, setSummary] = useState(project.description ?? "");
  const [status, setStatus] = useState(project.status);
  const [finish, setFinish] = useState(project.targetEndDate?.slice(0, 10) ?? "");

  useEffect(() => {
    setSummary(project.description ?? "");
    setStatus(project.status);
    setFinish(project.targetEndDate?.slice(0, 10) ?? "");
  }, [project.description, project.id, project.status, project.targetEndDate]);

  const statusChoices = editableStatuses.includes(status as (typeof editableStatuses)[number])
    ? editableStatuses
    : [status, ...editableStatuses];

  return (
    <section className="max-w-3xl space-y-5 rounded-md border border-slate-200 bg-white p-5 shadow-soft">
      <dl className="grid gap-4 sm:grid-cols-2">
        <Detail label="Customer" value={project.customer?.name ?? "No customer"} />
        <Detail label="Lead" value={leadName} />
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Status</dt>
          {canEdit ? (
            <dd className="mt-1">
              <select
                aria-label="Status"
                className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900"
                onChange={(event) => setStatus(event.target.value)}
                value={status}
              >
                {statusChoices.map((choice) => (
                  <option key={choice} value={choice}>
                    {statusLabels[choice] ?? choice}
                  </option>
                ))}
              </select>
            </dd>
          ) : (
            <dd className="mt-1 text-sm text-slate-900">{statusLabels[project.status] ?? project.status}</dd>
          )}
        </div>
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Target finish</dt>
          {canEdit ? (
            <dd className="mt-1">
              <input
                aria-label="Target finish"
                className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-900"
                onChange={(event) => setFinish(event.target.value)}
                type="date"
                value={finish}
              />
            </dd>
          ) : (
            <dd className="mt-1 text-sm text-slate-900">{project.targetEndDate?.slice(0, 10) || "—"}</dd>
          )}
        </div>
        <Detail label="Health" value={work.line} />
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Next milestone</dt>
          <dd className="mt-1 text-sm text-slate-900">
            {milestone ? (
              <Link className="font-medium text-brand hover:text-teal-800" href={`/projects/${project.id}/plan`}>
                {milestone.title}
                {milestoneWhen ? ` · ${milestoneWhen}` : ""}
              </Link>
            ) : (
              "None scheduled"
            )}
          </dd>
        </div>
      </dl>
      <div>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xs font-medium uppercase tracking-wide text-slate-500">Needs attention</h2>
          <Link className="text-sm font-medium text-brand hover:text-teal-800" href={`/today?projectId=${project.id}`}>
            Open in Today
          </Link>
        </div>
        {attention.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">Nothing needs attention.</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100">
            {attention.map(({ kind, task }) => {
              const owner = [task.assignee?.firstName, task.assignee?.lastName].filter(Boolean).join(" ").trim();
              const due = task.dueDate?.slice(0, 10);
              const nextStep = task.nextStep || task.latestExecutionUpdate?.nextStep || "";
              return (
                <li className="py-2" key={task.id}>
                  <div className="flex items-baseline justify-between gap-3">
                    <Link
                      className="font-medium text-slate-950 hover:text-teal-800"
                      href={`/today?projectId=${project.id}&work=${task.id}`}
                    >
                      {task.title}
                    </Link>
                    <span className={`shrink-0 text-xs font-semibold ${kind === "overdue" || kind === "blocked" ? "text-amber-800" : "text-slate-500"}`}>
                      {attentionLabel(kind)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {[owner || "Unassigned", due, nextStep].filter(Boolean).join(" · ")}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {commitments}
      <div>
        <h2 className="text-xs font-medium uppercase tracking-wide text-slate-500">Summary</h2>
        {canEdit ? (
          <form
            className="mt-2 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              void onSave?.({
                description: summary.trim(),
                status,
                targetEndDate: finish || null,
              });
            }}
          >
            <textarea
              aria-label="Summary"
              className="min-h-24 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
              onChange={(event) => setSummary(event.target.value)}
              value={summary}
            />
            <button
              className="rounded-md bg-slate-950 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-60"
              disabled={isSaving}
              type="submit"
            >
              {isSaving ? "Saving..." : "Save project"}
            </button>
          </form>
        ) : (
          <p className="mt-2 whitespace-pre-wrap text-sm text-slate-800">
            {project.description?.trim() ? project.description : "No summary yet."}
          </p>
        )}
      </div>
      <div>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xs font-medium uppercase tracking-wide text-slate-500">Team</h2>
          <Link className="text-sm font-medium text-brand hover:text-teal-800" href={`/projects/${project.id}/team`}>
            Open team
          </Link>
        </div>
        <ul className="mt-3 divide-y divide-slate-100">
          {(project.members ?? []).map((member) => {
            const name = [member.user?.firstName, member.user?.lastName].filter(Boolean).join(" ").trim() || member.user?.email || "Person";
            return (
              <li className="flex items-center justify-between py-2 text-sm" key={member.id}>
                <span className="text-slate-900">{name}</span>
                <span className="text-slate-500">{membershipLabel(member.role)}</span>
              </li>
            );
          })}
        </ul>
      </div>
      {slack}
    </section>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 text-sm text-slate-900">{value}</dd>
    </div>
  );
}

function membershipLabel(role: string) {
  if (role === "owner" || role === "manager") return "Lead";
  if (role === "viewer") return "Viewer";
  return "Contributor";
}
