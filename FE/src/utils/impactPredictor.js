/* ==========================================================================
   Weave — Impact Predictor
   Simulates downstream effect of delaying a task by N days.
   ========================================================================== */

export function calculateImpact(tasks, taskId, delayDays) {
  const chain = [];
  const visited = new Set([taskId]);
  const queue = [taskId];

  while (queue.length) {
    const current = queue.shift();
    const dependents = tasks.filter(
      (t) => t.dependencies && t.dependencies.includes(current)
    );

    dependents.forEach((dep) => {
      if (visited.has(dep.id)) return;
      visited.add(dep.id);
      chain.push({ task: dep, delay: delayDays });
      queue.push(dep.id);
    });
  }

  const affected = chain.map((c) => c.task);
  const involvedIds = new Set([taskId, ...affected.map((t) => t.id)]);

  const atRiskTasks = affected.filter((t) => {
    const hasDownstreamInChain = tasks.some(
      (other) =>
        involvedIds.has(other.id) &&
        other.dependencies &&
        other.dependencies.includes(t.id)
    );
    return !hasDownstreamInChain;
  });

  const peopleAffected = [
    ...new Set(affected.map((t) => t.assignee).filter(Boolean)),
  ];

  return {
    originId: taskId,
    delayDays,
    chain,
    affectedCount: affected.length,
    peopleAffected,
    atRiskTasks,
  };
}

export const ImpactPredictor = {
  calculateImpact,
};
