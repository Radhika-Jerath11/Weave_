/* ==========================================================================
   Weave — Task Manager
   Validation and dependent-lookup logic for tasks.
   ========================================================================== */

export function validateTask(tasks, title, assignee, excludeId) {
  const cleanTitle = title.trim();
  const cleanAssignee = assignee.trim();

  if (cleanTitle.length < 3) return 'Task title must be at least 3 characters.';
  if (cleanTitle.length > 100) return 'Task title must be under 100 characters.';
  if (!cleanAssignee) return 'Please provide an assignee.';

  const isDuplicate = tasks.some(
    (t) =>
      t.id !== excludeId &&
      t.title.trim().toLowerCase() === cleanTitle.toLowerCase()
  );
  if (isDuplicate) return 'A task with this title already exists.';

  return null;
}

export function getDependents(tasks, taskId) {
  return tasks.filter((t) => t.dependencies && t.dependencies.includes(taskId));
}

export const TaskManager = {
  validate: validateTask,
  getDependents,
};
