import { useState } from 'react';
import { getUnmetDependencies, isLocked } from '../utils/dependencyGraph';
import { calculateImpact } from '../utils/impactPredictor';

function getStatusBadge(task, locked) {
  if (task.status === 'DONE') return { cls: 'badge-done', label: '✓ DONE' };
  if (task.status === 'IN_PROGRESS') {
    return { cls: 'badge-inprogress', label: '🚧 IN PROGRESS' };
  }
  if (task.status === 'REVIEW') {
    return { cls: 'badge-review', label: '👀 IN REVIEW' };
  }
  return locked
    ? { cls: 'badge-locked', label: '🔒 LOCKED' }
    : { cls: 'badge-ready', label: '🔓 READY' };
}

function TaskDetailsContent({ task, tasks, onClose, onEdit, onDelete }) {
  const [delayDays, setDelayDays] = useState(2);
  const [impactResult, setImpactResult] = useState(null);

  const locked = isLocked(task, tasks);
  const isDone = task.status === 'DONE';
  const unmet = getUnmetDependencies(task, tasks)
    .map((u) => `'${u.title}'`)
    .join(', ');
  const statusBadge = getStatusBadge(task, locked);

  function handleCalculateImpact() {
    const days = Math.max(1, parseInt(delayDays, 10) || 1);
    setImpactResult(calculateImpact(tasks, task.id, days));
  }

  return (
    <div className="modal">
      <div className="modal-header">
        <h2 className="modal-title">Task Details</h2>
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label="Close modal"
        >
          &times;
        </button>
      </div>

      <div className="modal-body">
        <div style={{ marginBottom: 12 }}>
          <span className={`badge badge-priority-${task.priority}`}>
            {task.priority} PRIORITY
          </span>
          <span
            className={`badge ${statusBadge.cls}`}
            style={{ marginLeft: 8 }}
          >
            {statusBadge.label}
          </span>
        </div>

        <h3
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: '1.3rem',
            marginBottom: 8,
          }}
        >
          {task.title}
        </h3>

        <p
          style={{
            color: 'var(--text-muted)',
            fontSize: '0.9rem',
            marginBottom: 16,
          }}
        >
          {task.description || 'No description provided.'}
        </p>

        {locked && task.status === 'TODO' && (
          <div className="warning-box">
            <strong>Cannot move to In Progress</strong>
            <br />
            Complete {unmet} first.
          </div>
        )}

        {!isDone && (
          <div className="impact-simulator">
            <div className="impact-simulator-header">🔮 Simulate a delay</div>
            <div className="impact-simulator-controls">
              <input
                type="number"
                min="1"
                max="60"
                value={delayDays}
                onChange={(e) => setDelayDays(e.target.value)}
                className="form-control"
                style={{ width: 80, display: 'inline-block' }}
              />
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                days
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleCalculateImpact}
              >
                Calculate Impact
              </button>
            </div>

            {impactResult &&
              (impactResult.chain.length === 0 ? (
                <div className="impact-empty">
                  Nothing currently depends on this task — a delay here wouldn't
                  cascade to anything else.
                </div>
              ) : (
                <>
                  <div className="impact-chain">
                    {impactResult.chain.map((c) => (
                      <div key={c.task.id} className="impact-chain-row">
                        <span className="impact-arrow">↓ +{c.delay}d</span>
                        <span className="impact-task-name">{c.task.title}</span>
                      </div>
                    ))}
                  </div>
                  <div className="impact-summary">
                    <div className="impact-stat impact-stat-danger">
                      🔴 Project delay: {impactResult.delayDays} day
                      {impactResult.delayDays === 1 ? '' : 's'}
                    </div>
                    <div className="impact-stat">
                      ⚠ {impactResult.affectedCount} task
                      {impactResult.affectedCount === 1 ? '' : 's'} affected
                    </div>
                    <div className="impact-stat">
                      👥 {impactResult.peopleAffected.length}{' '}
                      {impactResult.peopleAffected.length === 1
                        ? 'person'
                        : 'people'}{' '}
                      affected
                    </div>
                    <div className="impact-stat">
                      🎯{' '}
                      {impactResult.atRiskTasks
                        .map((t) => t.title)
                        .join(', ') || 'Nothing further'}{' '}
                      at risk
                    </div>
                  </div>
                </>
              ))}
          </div>
        )}
      </div>

      <div className="modal-footer">
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => onDelete(task.id)}
        >
          Delete
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => onEdit(task)}
        >
          Edit
        </button>
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}

export function TaskDetailsModal({ task, tasks, onClose, onEdit, onDelete }) {
  return (
    <div
      className={`modal-backdrop${task ? ' active' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {task && (
        <TaskDetailsContent
          key={task.id}
          task={task}
          tasks={tasks}
          onClose={onClose}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      )}
    </div>
  );
}
