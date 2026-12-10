
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/useAuth';
import { fromServerTask, Weave } from '../services/api';
import '../styles/app.css';
import '../styles/analytics.css';

const STATUS_LABELS = {
  TODO: 'To Do',
  IN_PROGRESS: 'In Progress',
  REVIEW: 'Review',
  DONE: 'Done',
};

const PRIORITIES = ['HIGH', 'MEDIUM', 'LOW'];

function dateKey(date) {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function AnalyticsPage() {
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();

  const [tasks, setTasks] = useState([]);
  const [boardName, setBoardName] = useState('');
  const [criticalPath, setCriticalPath] = useState({
    path: [],
    total: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isLoggedIn) {
      navigate('/login', { replace: true });
      return;
    }

    let cancelled = false;
    let socket = null;

    async function loadAnalytics() {
      try {
        const boards = await Weave.listBoards();
        const board = Weave.pickBoard(boards);

        if (!board) {
          if (!cancelled) {
            setError('No board found. Create a board from Dashboard first.');
            setLoading(false);
          }
          return;
        }

        const boardId = board._id;
        const [boardData, cp] = await Promise.all([
          Weave.getBoard(boardId),
          Weave.criticalPath(boardId).catch(() => ({
            path: [],
            total: 0,
          })),
        ]);

        if (cancelled) return;

        setBoardName(boardData.board?.name || board.name || '');
        setTasks((boardData.tasks || []).map(fromServerTask));
        setCriticalPath(cp || { path: [], total: 0 });
        setLoading(false);

        socket = Weave.subscribe(
          boardId,
          ({ tasks: fresh }) => {
            if (!cancelled) {
              setTasks((fresh || []).map(fromServerTask));
            }
          }
        );
      } catch (err) {
        if (!cancelled) {
          setError(
            err.status === undefined
              ? "Can't reach the server. Is the backend running?"
              : err.message
          );
          setLoading(false);
        }
      }
    }

    loadAnalytics();

    return () => {
      cancelled = true;
      if (socket) socket.disconnect();
    };
  }, [isLoggedIn, navigate]);

  const analytics = useMemo(() => {
    const today = dateKey(new Date());
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    const nextWeekKey = dateKey(nextWeek);

    const status = {
      TODO: 0,
      IN_PROGRESS: 0,
      REVIEW: 0,
      DONE: 0,
    };

    const priority = {
      HIGH: 0,
      MEDIUM: 0,
      LOW: 0,
    };

    let overdue = 0;
    let dueSoon = 0;

    const members = {};

    tasks.forEach((task) => {
      if (status[task.status] !== undefined) {
        status[task.status]++;
      }

      const p = String(task.priority || 'MEDIUM').toUpperCase();
      if (priority[p] !== undefined) priority[p]++;

      if (task.status !== 'DONE' && task.dueDate) {
        const due = String(task.dueDate).slice(0, 10);

        if (due < today) overdue++;
        else if (due <= nextWeekKey) dueSoon++;
      }

      const member = task.assignee?.trim() || 'Unassigned';

      if (!members[member]) {
        members[member] = { total: 0, completed: 0 };
      }

      members[member].total++;

      if (task.status === 'DONE') {
        members[member].completed++;
      }
    });

    const total = tasks.length;
    const completed = status.DONE;

    return {
      total,
      completed,
      pending: total - completed,
      completionRate: total
        ? Math.round((completed / total) * 100)
        : 0,
      status,
      priority,
      overdue,
      dueSoon,
      members: Object.entries(members)
        .map(([name, data]) => ({
          name,
          ...data,
          rate: Math.round((data.completed / data.total) * 100),
        }))
        .sort((a, b) => b.total - a.total),
    };
  }, [tasks]);

  const statusColors = {
    TODO: '#C5B58C',
    IN_PROGRESS: '#A9B48E',
    REVIEW: '#D8CDAF',
    DONE: '#4F5A34',
  };

  return (
    <AppShell activeNav="analytics" tasks={tasks}>
      <section className="analytics-page">
        <div className="analytics-header">
          <div>
            <h1 className="page-title">Analytics</h1>
            <p className="page-subtitle">
              Track project performance and team progress.
            </p>
            {boardName && (
              <span className="analytics-board-name">{boardName}</span>
            )}
          </div>
        </div>

        {loading ? (
          <div className="analytics-message">Loading analytics...</div>
        ) : error ? (
          <div className="analytics-message analytics-error">{error}</div>
        ) : (
          <>
            <div className="analytics-stats">
              <div className="analytics-card">
                <span className="card-label">Total Tasks</span>
                <strong className="card-value">{analytics.total}</strong>
              </div>

              <div className="analytics-card">
                <span className="card-label">Completed</span>
                <strong className="card-value">
                  {analytics.completed}
                </strong>
              </div>

              <div className="analytics-card">
                <span className="card-label">In Progress</span>
                <strong className="card-value">
                  {analytics.status.IN_PROGRESS}
                </strong>
              </div>

              <div className="analytics-card">
                <span className="card-label">Overdue</span>
                <strong className="card-value">
                  {analytics.overdue}
                </strong>
              </div>
            </div>

            <div className="analytics-grid">
              <div className="analytics-panel">
                <h2>Task Status</h2>
                <p className="analytics-description">
                  Distribution of tasks across different stages.
                </p>

                {Object.entries(analytics.status).map(([key, value]) => (
                  <div className="analytics-bar-item" key={key}>
                    <div className="analytics-bar-label">
                      <span>{STATUS_LABELS[key]}</span>
                      <strong>{value}</strong>
                    </div>
                    <div className="analytics-bar-track">
                      <div
                        className="analytics-bar-fill"
                        style={{
                          width: `${analytics.total ? (value / analytics.total) * 100 : 0}%`,
                          background: statusColors[key],
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="analytics-panel">
                <h2>Priority Breakdown</h2>
                <p className="analytics-description">
                  Tasks grouped by priority level.
                </p>

                {PRIORITIES.map((p) => (
                  <div className="analytics-bar-item" key={p}>
                    <div className="analytics-bar-label">
                      <span>{p}</span>
                      <strong>{analytics.priority[p]}</strong>
                    </div>
                    <div className="analytics-bar-track">
                      <div
                        className={`analytics-bar-fill priority-${p.toLowerCase()}`}
                        style={{
                          width: `${analytics.total ? (analytics.priority[p] / analytics.total) * 100 : 0}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="analytics-panel">
                <h2>Project Completion</h2>
                <p className="analytics-description">
                  Overall task completion percentage.
                </p>

                <div className="completion-value">
                  {analytics.completionRate}%
                </div>

                <div className="analytics-bar-track completion-track">
                  <div
                    className="analytics-bar-fill completion-fill"
                    style={{
                      width: `${analytics.completionRate}%`,
                    }}
                  />
                </div>

                <p className="analytics-description">
                  {analytics.completed} completed out of {analytics.total}{' '}
                  tasks.
                </p>
              </div>

              <div className="analytics-panel">
                <h2>Deadline Tracking</h2>
                <p className="analytics-description">
                  Upcoming and overdue tasks.
                </p>

                <div className="deadline-row">
                  <span>Overdue tasks</span>
                  <strong>{analytics.overdue}</strong>
                </div>

                <div className="deadline-row">
                  <span>Due within 7 days</span>
                  <strong>{analytics.dueSoon}</strong>
                </div>

                <div className="deadline-row">
                  <span>Pending tasks</span>
                  <strong>{analytics.pending}</strong>
                </div>
              </div>
            </div>

            <div className="analytics-panel analytics-team">
              <h2>Team Performance</h2>
              <p className="analytics-description">
                Task distribution and completion by assignee.
              </p>

              {analytics.members.length === 0 ? (
                <p>No team tasks available yet.</p>
              ) : (
                <div className="analytics-table-wrap">
                  <table className="analytics-table">
                    <thead>
                      <tr>
                        <th>Team Member</th>
                        <th>Total Tasks</th>
                        <th>Completed</th>
                        <th>Completion Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.members.map((member) => (
                        <tr key={member.name}>
                          <td>{member.name}</td>
                          <td>{member.total}</td>
                          <td>{member.completed}</td>
                          <td>{member.rate}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="analytics-panel analytics-insights">
              <h2>Project Insights</h2>
              <p>
                {analytics.total === 0
                  ? 'Create tasks to start tracking project performance.'
                  : `${analytics.completionRate}% of project tasks are completed.`}
              </p>
              <p>
                {analytics.overdue > 0
                  ? `${analytics.overdue} unfinished tasks are overdue and may need attention.`
                  : 'There are no overdue unfinished tasks.'}
              </p>
              <p>
                {criticalPath.path?.length
                  ? `The critical path contains ${criticalPath.path.length} tasks with ${criticalPath.total} effort units remaining.`
                  : 'No active critical path information is available.'}
              </p>
            </div>
          </>
        )}
      </section>
    </AppShell>
  );
}
