"use client";

import React, { useEffect, useRef, useState } from "react";
import type { ApiTask } from "@/features/projects";
import { OutlineMark } from "@/components/plan/outline-mark";
import { outlinePlan } from "@/features/work/plan-outline";
import { isSubtask, outlineRoleOf } from "@/features/work/outline-role";
import { isWorkContainer, storedWorkStatus } from "@/features/work/work-count";
import { buildTimeline, getBarGeometry, shiftDate } from "@/components/planning/timeline-geometry";

export type PlanTimelineDependency = {
  id: string;
  predecessorTaskId: string;
  successorTaskId: string;
};

export type PlanSchedulePatch = {
  dueDate: string;
  plannedEndDate: string;
  plannedStartDate: string;
  startDate: string;
};

type PlanTimelineProps = {
  canReschedule?: boolean;
  dependencies: PlanTimelineDependency[];
  onReschedule?: (task: ApiTask, patch: PlanSchedulePatch) => void;
  tasks: ApiTask[];
  today: string;
};

type BarDrag = {
  deltaDays: number;
  finish: string;
  mode: "move" | "resize";
  originX: number;
  start: string;
  taskId: string;
};

const rowHeight = 40;
const minLabelWidth = 160;
const maxLabelWidth = 640;

function clampLabelWidth(value: number) {
  return Math.min(maxLabelWidth, Math.max(minLabelWidth, Math.round(value)));
}

function taskDates(task: ApiTask, tasks: readonly ApiTask[]): { finish: string | null; start: string | null } {
  const ownStart = task.plannedStartDate || task.startDate || null;
  const ownFinish = task.plannedEndDate || task.dueDate || null;
  if (ownStart || ownFinish) {
    const finish = ownFinish || ownStart;
    const start = ownStart || ownFinish;
    if (!start || !finish) return { finish: null, start: null };
    return finish < start ? { finish: start, start } : { finish, start };
  }
  if (!isWorkContainer(task, tasks)) return { finish: null, start: null };
  const children = tasks.filter((item) => item.parentTaskId === task.id);
  const dated = children.map((child) => taskDates(child, tasks)).filter((item) => item.start && item.finish);
  if (dated.length === 0) return { finish: null, start: null };
  const starts = dated.map((item) => item.start).filter((value): value is string => Boolean(value)).sort();
  const finishes = dated.map((item) => item.finish).filter((value): value is string => Boolean(value)).sort();
  return { finish: finishes.at(-1) ?? null, start: starts[0] ?? null };
}

function ownDates(task: ApiTask) {
  const start = (task.plannedStartDate || task.startDate || "").slice(0, 10);
  const finish = (task.plannedEndDate || task.dueDate || "").slice(0, 10);
  if (!start && !finish) return null;
  const resolvedFinish = finish || start;
  const resolvedStart = start || finish;
  if (!resolvedStart || !resolvedFinish) return null;
  return resolvedFinish < resolvedStart
    ? { finish: resolvedStart, start: resolvedStart }
    : { finish: resolvedFinish, start: resolvedStart };
}

function canMoveBar(task: ApiTask, tasks: readonly ApiTask[]) {
  const role = outlineRoleOf(task);
  if (role !== "work" && role !== "gate") return false;
  if (tasks.some((other) => other.parentTaskId === task.id)) return false;
  return Boolean(ownDates(task));
}

function barFill(task: ApiTask, tasks: readonly ApiTask[]) {
  if (isWorkContainer(task, tasks)) return "#e2e8f0";
  const status = storedWorkStatus(task.status);
  if (status === "done") return "#059669";
  if (status === "in_progress") return "#0284c7";
  if (status === "blocked") return "#fbbf24";
  return "#cbd5e1";
}

export function PlanTimeline({
  canReschedule = false,
  dependencies,
  onReschedule,
  tasks,
  today,
}: PlanTimelineProps) {
  const [labelWidth, setLabelWidth] = useState(280);
  const [barDrag, setBarDrag] = useState<BarDrag | null>(null);
  const drag = useRef<{ startWidth: number; startX: number } | null>(null);
  const barDragRef = useRef<BarDrag | null>(null);
  const namesRef = useRef<HTMLDivElement>(null);
  const userSized = useRef(false);
  const rows = outlinePlan(tasks);
  const dated = rows.map(({ task }) => {
    const dates = taskDates(task, tasks);
    return {
      finishDate: dates.finish,
      startDate: dates.start,
      taskKind: task.taskKind === "milestone" ? "milestone" as const : task.taskKind === "summary" ? "summary" as const : "standard" as const,
    };
  });
  const timeline = buildTimeline(dated, "week", null, today);
  const bars = new Map(
    rows.map(({ task }, index) => {
      const dates = taskDates(task, tasks);
      let geometry = dates.start && dates.finish
        ? getBarGeometry(
            {
              finishDate: dates.finish,
              startDate: dates.start,
              taskKind: task.taskKind === "milestone" ? "milestone" : "standard",
            },
            timeline,
          )
        : null;
      if (geometry && barDrag?.taskId === task.id && barDrag.deltaDays !== 0) {
        const shift = (barDrag.deltaDays / timeline.daysPerUnit) * timeline.unitWidth;
        geometry = barDrag.mode === "resize"
          ? { ...geometry, width: Math.max(8, geometry.width + shift) }
          : { ...geometry, x: geometry.x + shift };
      }
      return [task.id, geometry ? { ...geometry, index } : null] as const;
    }),
  );
  const drawable = dependencies.filter((dependency) => bars.get(dependency.predecessorTaskId) && bars.get(dependency.successorTaskId));
  const waiting = dependencies.length - drawable.length;
  const height = Math.max(rowHeight, rows.length * rowHeight);

  useEffect(() => {
    const root = namesRef.current;
    if (!root || userSized.current) return;
    const overflow = Math.max(
      0,
      ...[...root.querySelectorAll("p")].map((node) => node.scrollWidth - node.clientWidth),
    );
    if (overflow > 1) {
      setLabelWidth((current) => clampLabelWidth(current + overflow + 16));
    }
  }, [tasks]);

  function beginBarDrag(event: React.PointerEvent<SVGElement>, task: ApiTask, mode: "move" | "resize") {
    if (!canReschedule || !canMoveBar(task, tasks)) return;
    const dates = ownDates(task);
    if (!dates) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const next = {
      deltaDays: 0,
      finish: dates.finish,
      mode,
      originX: event.clientX,
      start: dates.start,
      taskId: task.id,
    };
    barDragRef.current = next;
    setBarDrag(next);
  }

  function moveBarDrag(event: React.PointerEvent<SVGElement>) {
    const current = barDragRef.current;
    if (!current || !Number.isFinite(event.clientX)) return;
    const pxPerDay = timeline.unitWidth / timeline.daysPerUnit;
    const deltaDays = Math.round((event.clientX - current.originX) / pxPerDay);
    if (deltaDays === current.deltaDays) return;
    const next = { ...current, deltaDays };
    barDragRef.current = next;
    setBarDrag(next);
  }

  function endBarDrag() {
    const current = barDragRef.current;
    barDragRef.current = null;
    setBarDrag(null);
    if (!current || current.deltaDays === 0 || !onReschedule) return;
    const task = tasks.find((item) => item.id === current.taskId);
    if (!task) return;
    const start = current.mode === "move" ? shiftDate(current.start, current.deltaDays) : current.start;
    const shiftedFinish = shiftDate(current.finish, current.deltaDays);
    const finish = shiftedFinish < start ? start : shiftedFinish;
    const date = outlineRoleOf(task) === "gate" ? start : finish;
    void onReschedule(task, {
      dueDate: outlineRoleOf(task) === "gate" ? start : date,
      plannedEndDate: outlineRoleOf(task) === "gate" ? start : date,
      plannedStartDate: start,
      startDate: start,
    });
  }

  if (rows.length === 0) {
    return <p className="px-4 py-6 text-sm text-slate-500">This project has no work items yet.</p>;
  }

  return (
    <section className="overflow-hidden rounded-md border border-slate-200 bg-white">
      <div className="flex min-w-0">
        <div className="shrink-0" data-testid="timeline-names" ref={namesRef} style={{ width: labelWidth }}>
          {rows.map(({ depth, task }) => {
            const names = dependencies
              .filter((dependency) => dependency.successorTaskId === task.id)
              .map((dependency) => tasks.find((item) => item.id === dependency.predecessorTaskId)?.title)
              .filter((title): title is string => Boolean(title));
            return (
              <div className="flex h-10 items-center gap-1.5 px-3" key={task.id} style={{ paddingLeft: 12 + depth * 12 }}>
                <OutlineMark role={outlineRoleOf(task)} subtask={isSubtask(task, tasks)} />
                <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-950" title={task.title}>{task.title}</p>
                {names.length > 0 ? (
                  <p className="truncate text-[11px] text-sky-800" title={names.join(", ")}>
                    <span className="sr-only">Dependencies for {task.title}: </span>
                    {names.join(" · ")}
                  </p>
                ) : null}
                </div>
              </div>
            );
          })}
        </div>
        <div
          aria-label="Resize task names"
          aria-orientation="vertical"
          aria-valuemax={maxLabelWidth}
          aria-valuemin={minLabelWidth}
          aria-valuenow={labelWidth}
          className="w-2 shrink-0 cursor-col-resize border-x border-slate-200 bg-slate-100 hover:bg-slate-300"
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            userSized.current = true;
            event.preventDefault();
            setLabelWidth((current) => clampLabelWidth(current + (event.key === "ArrowRight" ? 24 : -24)));
          }}
          onPointerDown={(event) => {
            userSized.current = true;
            drag.current = { startWidth: labelWidth, startX: event.clientX };
            event.currentTarget.setPointerCapture?.(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (!drag.current || !Number.isFinite(event.clientX)) return;
            setLabelWidth(clampLabelWidth(drag.current.startWidth + event.clientX - drag.current.startX));
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
          role="separator"
          tabIndex={0}
          title="Drag to read task names"
        />
        <div className="min-w-0 flex-1 overflow-x-auto">
        <svg
          aria-label="Project timeline"
          className="block h-auto"
          height={height}
          role="img"
          viewBox={`0 0 ${timeline.width} ${height}`}
          width={timeline.width}
        >
          {timeline.todayX != null ? (
            <line stroke="#94a3b8" strokeDasharray="3 3" x1={timeline.todayX} x2={timeline.todayX} y1={0} y2={height} />
          ) : null}
          {drawable.map((dependency) => {
            const predecessor = bars.get(dependency.predecessorTaskId);
            const successor = bars.get(dependency.successorTaskId);
            if (!predecessor || !successor) return null;
            const sourceX = predecessor.x + predecessor.width;
            const targetX = successor.x;
            const sourceY = predecessor.index * rowHeight + rowHeight / 2;
            const targetY = successor.index * rowHeight + rowHeight / 2;
            const midX = sourceX + (targetX - sourceX) / 2;
            return (
              <path
                d={`M ${sourceX} ${sourceY} L ${midX} ${sourceY} L ${midX} ${targetY} L ${targetX} ${targetY}`}
                data-dependency-id={dependency.id}
                fill="none"
                key={dependency.id}
                stroke="#0369a1"
                strokeWidth={1.5}
              />
            );
          })}
          {rows.map(({ task }) => {
            const bar = bars.get(task.id);
            if (!bar) return null;
            const dates = taskDates(task, tasks);
            const overdue = !isWorkContainer(task, tasks) && task.status !== "done" && Boolean(dates.finish && dates.finish < today);
            const movable = canReschedule && canMoveBar(task, tasks);
            if (outlineRoleOf(task) === "gate") {
              const postX = bar.x + 8;
              const crossY = bar.index * rowHeight + 10;
              const baseY = bar.index * rowHeight + 28;
              return (
                <g key={task.id}>
                  {movable ? (
                    <rect
                      aria-label={`Move ${task.title}`}
                      fill="transparent"
                      height={24}
                      onPointerDown={(event) => beginBarDrag(event, task, "move")}
                      onPointerMove={moveBarDrag}
                      onPointerUp={endBarDrag}
                      style={{ cursor: "grab" }}
                      width={20}
                      x={postX - 10}
                      y={crossY - 4}
                    />
                  ) : null}
                  <path
                    d={`M ${postX - 7} ${baseY} V ${crossY} H ${postX + 7} V ${baseY} M ${postX - 5} ${crossY} v4 h10 v-4`}
                    data-task-id={task.id}
                    fill="none"
                    pointerEvents="none"
                    stroke={overdue ? "#e11d48" : "#0f172a"}
                    strokeWidth={1.6}
                  />
                </g>
              );
            }
            return (
              <g key={task.id}>
                <rect
                  aria-label={movable ? `Move ${task.title}` : undefined}
                  data-task-id={task.id}
                  fill={barFill(task, tasks)}
                  height={16}
                  onPointerDown={movable ? (event) => beginBarDrag(event, task, "move") : undefined}
                  onPointerMove={movable ? moveBarDrag : undefined}
                  onPointerUp={movable ? endBarDrag : undefined}
                  rx={4}
                  stroke={overdue ? "#e11d48" : "transparent"}
                  strokeWidth={overdue ? 2 : 0}
                  style={movable ? { cursor: "grab" } : undefined}
                  width={bar.width}
                  x={bar.x}
                  y={bar.index * rowHeight + 12}
                />
                {movable ? (
                  <rect
                    aria-label={`Resize ${task.title}`}
                    fill="#0f172a"
                    height={16}
                    onPointerDown={(event) => beginBarDrag(event, task, "resize")}
                    onPointerMove={moveBarDrag}
                    onPointerUp={endBarDrag}
                    style={{ cursor: "ew-resize" }}
                    width={6}
                    x={bar.x + bar.width - 6}
                    y={bar.index * rowHeight + 12}
                  />
                ) : null}
              </g>
            );
          })}
        </svg>
        </div>
      </div>
      {waiting > 0 ? (
        <p className="border-t border-slate-100 px-3 py-2 text-xs text-slate-500">
          {waiting} of {dependencies.length} links need a date on both tasks before they can be drawn.
        </p>
      ) : null}
    </section>
  );
}
