import { useState } from 'react';
import { isLocked } from '../utils/dependencyGraph';

const COLUMNS = [
  { status: 'TODO', label: 'TODO', indicatorClass: 'status-todo' },
  {
    status: 'IN_PROGRESS',
    label: 'IN PROGRESS',
    indicatorClass: 'status-in-progress',
  },
  { status: 'REVIEW', label: 'REVIEW', indicatorClass: 'status-review' },
  { status: 'DONE', label: 'DONE', indicatorClass: 'status-done' },
];

export function KanbanBoard({ tasks, searchTerm, onMoveTask, onSelectTask }) {
  const [draggedId, setDraggedId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);

  const q = searchTerm.toLowerCase();
  const filtered = tasks.filter(
    (t) =>
      t.title.toLowerCase().includes(q) ||
      (t.description && t.description.toLowerCase().includes(q))
  );

  return (
    <div className="kanban-board">
      {COLUMNS.map((col) => {
        const colTasks = filtered.filter((t) => t.status === col.status);
        const totalInCol = tasks.filter((t) => t.status === col.status).length;

        return (
          <div key={col.status} className="kanban-column" data-status={col.status}>
            <div className="column-header">
              <div className="column-title-group">
                <span className={`status-indicator ${col.indicatorClass}`} />
                <h3 className="column-title">{col.label}</h3>
              </div>
              <span className="task-count">{totalInCol}</span>
            </div>

            <div
              className={`task-list${dragOverCol === col.status ? ' drag-over' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverCol !== col.status) setDragOverCol(col.status);
              }}
              onDragLeave={() => {
                if (dragOverCol === col.status) setDragOverCol(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverCol(null);
                const id = e.dataTransfer.getData('text/plain') || draggedId;
                setDraggedId(null);
                if (id) onMoveTask(id, col.status);
              }}
            >
              {colTasks.length === 0 ? (
                <div className="empty-column">
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <line x1="8" y1="12" x2="16" y2="12" />
                  </svg>
                  <span>No tasks here</span>
                </div>
              ) : (
                colTasks.map((task) => {
                  const locked = isLocked(task, tasks);
                  const isDone = task.status === 'DONE';
                  const hasDeps =
                    task.dependencies && task.dependencies.length > 0;

                  const cardClasses = [
                    'task-card',
                    draggedId === task.id ? 'dragging' : '',
                    isDone
                      ? 'is-done'
                      : locked
                        ? 'is-locked'
                        : hasDeps
                          ? 'is-unlocked'
                          : '',
                  ]
                    .filter(Boolean)
                    .join(' ');

                  const formattedDate = task.dueDate
                    ? new Date(task.dueDate).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      })
                    : 'No date';
                  const initial = (task.assignee || 'U')
                    .charAt(0)
                    .toUpperCase();

                  return (
                    <div
                      key={task.id}
                      className={cardClasses}
                      draggable
                      onDragStart={(e) => {
                        setDraggedId(task.id);
                        e.dataTransfer.setData('text/plain', task.id);
                      }}
                      onDragEnd={() => {
                        setDraggedId(null);
                        setDragOverCol(null);
                      }}
                      onClick={() => onSelectTask(task)}
                    >
                      <div className="task-card-header">
                        <h4 className="task-title">{task.title}</h4>
                        {isDone ? (
                          <span className="badge badge-done">✓ DONE</span>
                        ) : locked ? (
                          <span className="badge badge-locked">🔒 LOCKED</span>
                        ) : hasDeps ? (
                          <span className="badge badge-ready">🔓 READY</span>
                        ) : null}
                      </div>

                      <p className="task-desc">
                        {task.description || 'No description provided.'}
                      </p>

                      {hasDeps && (
                        <div className="card-dependencies">
                          <div className="dep-label">Depends on:</div>
                          {task.dependencies.map((depId) => {
                            const dTask = tasks.find((t) => t.id === depId);
                            if (!dTask) return null;
                            const met = dTask.status === 'DONE';
                            return (
                              <div
                                key={depId}
                                className={`dep-item ${met ? 'met' : 'unmet'}`}
                              >
                                <span>{met ? '✓' : '❌'}</span>
                                <span>{dTask.title}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div className="task-card-footer">
                        <div
                          style={{
                            display: 'flex',
                            gap: 6,
                            alignItems: 'center',
                          }}
                        >
                          <span
                            className={`badge badge-priority-${task.priority}`}
                          >
                            {task.priority}
                          </span>
                          <span className="task-date">
                            {isDone && task.completedAt
                              ? `Completed ${task.completedAt}`
                              : formattedDate}
                          </span>
                        </div>
                        <div
                          className="avatar"
                          style={{
                            width: 24,
                            height: 24,
                            fontSize: '0.75rem',
                          }}
                        >
                          {initial}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
