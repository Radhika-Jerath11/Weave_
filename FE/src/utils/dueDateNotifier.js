/* ==========================================================================
   Weave — Due Date Notifications
   ========================================================================== */

export function isDueTomorrow(dueDate) {
  if (!dueDate) return false;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const due = new Date(dueDate + 'T00:00:00');
  return due.getTime() === tomorrow.getTime();
}

export function getTasksDueTomorrow(tasks) {
  return tasks.filter((t) => t.status !== 'DONE' && isDueTomorrow(t.dueDate));
}

export function isOverdue(dueDate, status) {
  if (!dueDate || status === 'DONE') return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dueDate + 'T00:00:00');
  return due.getTime() < today.getTime();
}

export function getOverdueTasks(tasks) {
  return tasks.filter((t) => isOverdue(t.dueDate, t.status));
}

export function requestNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission === 'default') {
    Notification.requestPermission();
  }
}

export function notifyDueTomorrow(tasks, fallback) {
  const dueTasks = getTasksDueTomorrow(tasks);

  dueTasks.forEach((task) => {
    const canNotify =
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted';
    if (canNotify) {
      new Notification('Task due tomorrow', {
        body: `"${task.title}" is due tomorrow.`,
        tag: 'taskflow-due-' + task.id,
      });
    } else if (typeof fallback === 'function') {
      fallback(task);
    }
  });

  return dueTasks;
}

export const DueDateNotifier = {
  isDueTomorrow,
  getTasksDueTomorrow,
  isOverdue,
  getOverdueTasks,
  requestPermission: requestNotificationPermission,
  notifyDueTomorrow,
};
