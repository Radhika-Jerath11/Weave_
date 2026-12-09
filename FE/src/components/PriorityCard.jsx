import { getNextBestTask } from '../utils/priorityEngine';

export function PriorityCard({ tasks, currentUserName, visible, onStartTask }) {
  if (!visible) return null;
  const best = getNextBestTask(tasks, currentUserName);
  if (!best) return null;

  return (
    <div className="priority-card">
      <div className="priority-card-eyebrow">🎯 Your next best task</div>
      <div className="priority-card-body">
        <div className="priority-card-main">
          <h2 className="priority-card-title">{best.task.title}</h2>
          <div className="priority-card-tags">
            <span className="priority-tag ready">🔓 Ready</span>
            {best.downstream > 0 && (
              <span className="priority-tag impact">⚡ High impact</span>
            )}
            {best.task.assignee === currentUserName && (
              <span className="priority-tag you">👤 Assigned to you</span>
            )}
            {best.isOverdue ? (
              <span className="priority-tag overdue">🔴 Overdue</span>
            ) : best.isDueTomorrow ? (
              <span className="priority-tag due">⏰ Due tomorrow</span>
            ) : null}
          </div>
          <div className="priority-card-why">
            <span className="priority-why-label">Why this task?</span>
            <ul className="priority-why-list">
              {best.breakdown.length > 0 ? (
                best.breakdown.map((b, idx) => <li key={idx}>{b.reason}</li>)
              ) : (
                <li>It's ready to start and nothing is blocking it.</li>
              )}
            </ul>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => onStartTask(best.task)}
        >
          Start Task
        </button>
      </div>
    </div>
  );
}
