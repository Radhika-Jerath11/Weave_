/* ==========================================================================
   Weave — Priority Engine
   Scores every currently-workable task on four factors and returns the
   highest scorer plus the reasons why.
   ========================================================================== */

import { getDownstreamCount, isLocked } from './dependencyGraph';
import { isDueTomorrow, isOverdue } from './dueDateNotifier';

const WEIGHTS = {
  downstreamPerTask: 10,
  assignedToYou: 15,
  priority: { HIGH: 10, MEDIUM: 5, LOW: 0 },
  overdue: 25,
  dueTomorrow: 12,
};

export function scoreTask(task, tasks, currentUserName) {
  const breakdown = [];
  let total = 0;

  const downstream = getDownstreamCount(tasks, task.id);
  if (downstream > 0) {
    const pts = downstream * WEIGHTS.downstreamPerTask;
    total += pts;
    breakdown.push({
      points: pts,
      reason: `Completing it unlocks ${downstream} downstream task${downstream === 1 ? '' : 's'}.`,
    });
  }

  const overdue = isOverdue(task.dueDate, task.status);
  const dueTomorrow = isDueTomorrow(task.dueDate);

  if (overdue) {
    total += WEIGHTS.overdue;
    breakdown.push({ points: WEIGHTS.overdue, reason: "It's already overdue." });
  } else if (dueTomorrow) {
    total += WEIGHTS.dueTomorrow;
    breakdown.push({
      points: WEIGHTS.dueTomorrow,
      reason: "It's due tomorrow.",
    });
  }

  if (currentUserName && task.assignee === currentUserName) {
    total += WEIGHTS.assignedToYou;
    breakdown.push({
      points: WEIGHTS.assignedToYou,
      reason: "It's assigned to you.",
    });
  }

  const priorityPts = WEIGHTS.priority[task.priority] || 0;
  if (priorityPts > 0) {
    total += priorityPts;
    breakdown.push({
      points: priorityPts,
      reason: `Marked ${task.priority} priority.`,
    });
  }

  breakdown.sort((a, b) => b.points - a.points);
  return {
    total,
    breakdown,
    downstream,
    isOverdue: overdue,
    isDueTomorrow: dueTomorrow,
  };
}

export function getNextBestTask(tasks, currentUserName) {
  const candidates = tasks.filter(
    (t) => t.status !== 'DONE' && !isLocked(t, tasks)
  );

  if (candidates.length === 0) return null;

  const scored = candidates.map((task) => ({
    task,
    ...scoreTask(task, tasks, currentUserName),
  }));

  scored.sort((a, b) => b.total - a.total);
  return scored[0];
}

export const PriorityEngine = {
  getDownstreamCount,
  scoreTask,
  getNextBestTask,
};
