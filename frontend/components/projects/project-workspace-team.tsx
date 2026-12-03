import React from "react";
import { SectionCard } from "@/components/ui/card";
import { SectionHeader } from "@/components/ui/section-header";
import { personLabel } from "@/features/work/owner-filter";
import type {
  ApiProjectMemberCandidate,
  ApiProjectMember,
} from "@/lib/api/client";

type ProjectWorkspaceTeamProps = {
  availableUsers?: ApiProjectMemberCandidate[];
  search?: string;
  onSearchChange?: (search: string) => void;
  isSaving?: boolean;
  onAddMember?: (input: { role: string; userId: string }) => void;
  onRemoveMember?: (memberId: string) => void;
  onUpdateMember?: (memberId: string, input: { role: string }) => void;
  members: ApiProjectMember[];
};

const projectRoles = [
  { label: "Lead", value: "owner" },
  { label: "Contributor", value: "contributor" },
  { label: "Viewer", value: "viewer" },
];

export function ProjectWorkspaceTeam({
  availableUsers = [],
  search = "",
  onSearchChange,
  isSaving = false,
  members,
  onAddMember,
  onRemoveMember,
  onUpdateMember,
}: ProjectWorkspaceTeamProps) {
  const [userId, setUserId] = React.useState("");
  const [role, setRole] = React.useState("contributor");
  const memberUserIds = new Set(members.map((member) => member.userId));
  const usersToAdd = availableUsers.filter(
    (user) => !memberUserIds.has(user.id),
  );

  const selectedUser = usersToAdd.find((user) => user.id === userId);
  const allowedRoles = normalizeMembershipRoles(selectedUser?.allowedProjectRoles);
  const effectiveRole = allowedRoles.includes(role)
    ? role
    : (allowedRoles[0] ?? "viewer");

  return (
    <SectionCard>
      <SectionHeader
        count={members.length}
        description="Project roles for assigned team members."
        layout="compact"
        title="Team Members"
      />

      {onAddMember && onSearchChange ? (
        <label className="mt-4 block text-sm font-medium text-slate-700">
          Search members
          <input
            className="mt-2 w-full rounded-md border p-2"
            maxLength={100}
            value={search}
            onChange={(event) => {
              setUserId("");
              onSearchChange(event.target.value);
            }}
          />
        </label>
      ) : null}
      {onAddMember ? (
        <div className="mt-5 grid gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 md:grid-cols-[1fr_0.6fr_auto] md:items-end">
          <label className="block text-sm font-medium text-slate-700">
            Add member
            <select
              className="mt-2 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              onChange={(event) => setUserId(event.target.value)}
              value={userId}
            >
              <option value="">Select user</option>
              {usersToAdd.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.displayName} ({user.email})
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Role in project
            <select
              className="mt-2 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              onChange={(event) => setRole(event.target.value)}
              value={effectiveRole}
            >
              {projectRoles
                .filter((item) => allowedRoles.includes(item.value))
                .map((projectRole) => (
                  <option key={projectRole.value} value={projectRole.value}>
                    {projectRole.label}
                  </option>
                ))}
            </select>
          </label>
          <button
            className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!selectedUser || isSaving}
            onClick={() => {
              onAddMember({ role: effectiveRole, userId });
              setUserId("");
              setRole("contributor");
            }}
            type="button"
          >
            Add
          </button>
        </div>
      ) : null}

      <div className="mt-5 overflow-x-auto">
        <div className="hidden min-w-[860px] grid-cols-[1fr_1.2fr_0.8fr_0.7fr_0.8fr_auto] border-b border-slate-200 bg-slate-50 px-3 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 md:grid">
          <span>Name</span>
          <span>Email</span>
          <span>Role</span>
          <span>Status</span>
          <span>Date Added</span>
          <span>Actions</span>
        </div>
        {members.length === 0 ? (
          <p className="py-4 text-sm text-slate-500">No members yet.</p>
        ) : null}
        {members.map((member) => (
          <article
            className="grid min-w-[860px] gap-3 border-b border-slate-100 px-3 py-3 text-sm last:border-b-0 md:grid-cols-[1fr_1.2fr_0.8fr_0.7fr_0.8fr_auto] md:items-center"
            key={member.id}
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 md:hidden">
                Name
              </p>
              <h3 className="font-semibold text-slate-950">
                {member.user ? personLabel(member.user, "Unknown user") : "Unknown user"}
              </h3>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 md:hidden">
                Email
              </p>
              <p className="text-slate-600">{member.user?.email ?? ""}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 md:hidden">
                Role
              </p>
              {onUpdateMember ? (
                <select
                  className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm capitalize outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                  disabled={isSaving}
                  onChange={(event) =>
                    onUpdateMember(member.id, { role: event.target.value })
                  }
                  value={member.role === "manager" ? "owner" : member.role}
                >
                  {projectRoles.map((projectRole) => (
                    <option key={projectRole.value} value={projectRole.value}>
                      {projectRole.label}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="capitalize text-slate-600">
                  {formatLabel(member.role)}
                </span>
              )}
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 md:hidden">
                Status
              </p>
              <span className="capitalize text-slate-600">
                {formatLabel(member.user?.status ?? "active")}
              </span>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 md:hidden">
                Date Added
              </p>
              <span className="text-slate-600">
                {formatDate(member.createdAt)}
              </span>
            </div>
            <div>
              {onRemoveMember ? (
                <button
                  className="rounded-md border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={isSaving}
                  onClick={() => onRemoveMember(member.id)}
                  type="button"
                >
                  Remove
                </button>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </SectionCard>
  );
}

function normalizeMembershipRoles(roles?: string[]) {
  const source = roles ?? projectRoles.map((item) => item.value);
  const normalized = source.map((role) => (role === "manager" ? "owner" : role));
  return [...new Set(normalized)];
}

function formatLabel(value: string) {
  if (value === "owner" || value === "manager") return "Lead";
  return value.replaceAll("_", " ");
}

function formatDate(value?: string) {
  if (!value) {
    return "Not recorded";
  }

  return new Intl.DateTimeFormat("en", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}
