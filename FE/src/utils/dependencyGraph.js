/* ==========================================================================
   Weave — Dependency Graph Engine
   Pure logic only: no DOM, no localStorage, no UI.
   Task shape expected: { id, status, dependencies: [id, id, ...] }
   ========================================================================== */

export function wouldCreateCycle(tasks, taskId, newDependsOn) {
  const byId = new Map(tasks.map((t) => [t.id, t]));

  if (newDependsOn.includes(taskId)) return true;

  const visiting = new Set();
  const visited = new Set();

  function dfs(currentId) {
    if (currentId === taskId) return true;
    if (visited.has(currentId)) return false;
    if (visiting.has(currentId)) return false;

    visiting.add(currentId);
    const current = byId.get(currentId);
    const deps = current ? current.dependencies || [] : [];

    for (const depId of deps) {
      if (dfs(depId)) return true;
    }

    visiting.delete(currentId);
    visited.add(currentId);
    return false;
  }

  return newDependsOn.some((depId) => dfs(depId));
}

export function isLocked(task, tasks) {
  if (!task.dependencies || task.dependencies.length === 0) return false;
  const byId = new Map(tasks.map((t) => [t.id, t]));
  return task.dependencies.some((depId) => {
    const dep = byId.get(depId);
    return !dep || dep.status !== 'DONE';
  });
}

export function getUnmetDependencies(task, tasks) {
  if (!task.dependencies) return [];
  const byId = new Map(tasks.map((t) => [t.id, t]));
  return task.dependencies
    .map((depId) => byId.get(depId))
    .filter((dep) => dep && dep.status !== 'DONE');
}

export function recomputeLocks(tasks) {
  const result = new Map();
  tasks.forEach((t) => result.set(t.id, isLocked(t, tasks)));
  return result;
}

export function getDownstreamCount(tasks, taskId) {
  const visited = new Set();
  const queue = [taskId];

  while (queue.length) {
    const current = queue.shift();
    const dependents = tasks.filter(
      (t) => t.dependencies && t.dependencies.includes(current)
    );
    dependents.forEach((dep) => {
      if (!visited.has(dep.id)) {
        visited.add(dep.id);
        queue.push(dep.id);
      }
    });
  }

  return visited.size;
}

export const DependencyGraph = {
  wouldCreateCycle,
  isLocked,
  getUnmetDependencies,
  recomputeLocks,
  getDownstreamCount,
};
