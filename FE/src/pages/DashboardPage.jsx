import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { DependencyGraphView } from '../components/DependencyGraphView';
import { KanbanBoard } from '../components/KanbanBoard';
import { PriorityCard } from '../components/PriorityCard';
import { TaskDetailsModal } from '../components/TaskDetailsModal';
import { TaskModal } from '../components/TaskModal';
import { ToastContainer } from '../components/ToastContainer';
import { useAuth } from '../context/useAuth';
import { useToasts } from '../hooks/useToasts';
import {
  fromServerTask,
  STATUS_TO_API,
  toActivityItem,
  Weave,
} from '../services/api';
import '../styles/app.css';
import { isLocked } from '../utils/dependencyGraph';
import {
  notifyDueTomorrow,
  requestNotificationPermission,
} from '../utils/dueDateNotifier';
import { getDependents } from '../utils/taskManager';


const OFFLINE_MSG = "Can't reach the server — is the backend running?";
const errText = (err) => (err.status === undefined ? OFFLINE_MSG : err.message);

export function DashboardPage() {
  const { user, isLoggedIn, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const tabParam = searchParams.get('tab');
  const activeTab =
    tabParam === 'dependencies' || tabParam === 'activity'
      ? tabParam
      : 'dashboard';

  const [board, setBoard] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [activities, setActivities] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [detailsTaskId, setDetailsTaskId] = useState(null);

  const { toasts, showToast } = useToasts(3500);
  const socketRef = useRef(null);

  const displayName = user ? user.name || user.email.split('@')[0] : '';

  const handleSelectTab = useCallback(
    (tab) => {
      setSearchParams(tab === 'dashboard' ? {} : { tab });
    },
    [setSearchParams]
  );

  const applyServerState = useCallback((data) => {
    if (data?.tasks) setTasks(data.tasks.map(fromServerTask));
    if (data?.activities) setActivities(data.activities.map(toActivityItem));
  }, []);

  // Load board + Socket.IO subscription
  useEffect(() => {
    if (isLoggedIn && sessionStorage.getItem('weaveInviteToken')) {
      navigate('/accept-invite', { replace: true });
      return;
    }

    requestNotificationPermission();

    if (!isLoggedIn || !user) return;

    let cancelled = false;

    async function loadBoard() {
      try {
        const boards = await Weave.listBoards();
        if (cancelled) return;
        const picked =
          Weave.pickBoard(boards) ||
          (await Weave.createBoard(`${displayName}'s Board`));
        if (cancelled) return;
        setBoard(picked);

        const boardData = await Weave.getBoard(picked._id);
        if (cancelled) return;
        if (boardData.board) setBoard(boardData.board);
        applyServerState(boardData);

        const mappedTasks = (boardData.tasks || []).map(fromServerTask);
        notifyDueTomorrow(mappedTasks, (task) => {
          showToast('Due Tomorrow', `"${task.title}" is due tomorrow.`);
        });

        socketRef.current = Weave.subscribe(
          picked._id,
          ({ tasks: fresh, activities: acts, event }) => {
            applyServerState({ tasks: fresh, activities: acts });
            const names = ((event && event.unlocked) || [])
              .map((id) => fresh.find((t) => t._id === id)?.title)
              .filter(Boolean);
            if (names.length) {
              showToast(
                'Unlocked',
                names.join(', ') +
                  (names.length === 1 ? ' is' : ' are') +
                  ' now ready to start.'
              );
            }
          }
        );
      } catch (err) {
        if (!cancelled) {
          showToast('Could not load your board', errText(err));
        }
      }
    }

    loadBoard();

    return () => {
      cancelled = true;
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [isLoggedIn, user, displayName, navigate, applyServerState, showToast]);

  const detailsTask = useMemo(
    () => tasks.find((t) => t.id === detailsTaskId) || null,
    [tasks, detailsTaskId]
  );

  const collaboratorNames = useMemo(() => {
    if (!board) return displayName ? [displayName] : [];
    const list = [board.owner, ...(board.members || [])]
      .filter(Boolean)
      .map((c) => c.name || c.email)
      .filter(Boolean);
    return [...new Set(list)];
  }, [board, displayName]);

  const countByStatus = useMemo(() => {
    const counts = { TODO: 0, IN_PROGRESS: 0, REVIEW: 0, DONE: 0 };
    tasks.forEach((t) => {
      if (counts[t.status] !== undefined) counts[t.status] += 1;
    });
    return counts;
  }, [tasks]);

  async function handleMoveTask(taskId, targetStatus) {
    const task = tasks.find((t) => t.id === taskId);
    if (!task || task.status === targetStatus) return;

    if (task.status === 'DONE' && targetStatus !== 'DONE') {
      showToast(
        'Task Completed',
        `'${task.title}' is already Done and can't be moved back.`
      );
      return;
    }

    try {
      const res = await Weave.moveTask(taskId, STATUS_TO_API[targetStatus]);
      applyServerState(res);
    } catch (err) {
      if (err.status === 409) {
        showToast('Task Locked', err.message);
        if (err.data?.activities) {
          applyServerState({ activities: err.data.activities });
        }
      } else {
        showToast('Could not move task', errText(err));
      }
    }
  }

  async function handleTaskFormSubmit({
    title,
    description,
    assignee,
    priority,
    dueDate,
    status,
    selectedDeps,
  }) {
    if (!board) {
      throw new Error(OFFLINE_MSG);
    }

    const fields = { title, description, assignee, priority, dueDate };

    try {
      if (editingTask) {
        const sameDeps =
          JSON.stringify([...(editingTask.dependencies || [])].sort()) ===
          JSON.stringify([...selectedDeps].sort());
        let res;
        if (!sameDeps) {
          res = await Weave.setDependencies(editingTask.id, selectedDeps);
        }
        res = await Weave.updateTask(editingTask.id, fields);
        if (editingTask.status !== status) {
          res = await Weave.moveTask(editingTask.id, STATUS_TO_API[status]);
        }
        applyServerState(res);
      } else {
        let res = await Weave.createTask(board._id, {
          ...fields,
          dependsOn: selectedDeps,
        });
        if (status !== 'TODO') {
          try {
            res = await Weave.moveTask(res.task._id, STATUS_TO_API[status]);
          } catch (err) {
            showToast('Created in TODO', err.message);
          }
        }
        applyServerState(res);
      }

      setTaskModalOpen(false);
      setEditingTask(null);
    } catch (err) {
      throw new Error(errText(err), { cause: err });
    }
  }

  async function handleDeleteTask(taskId) {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    const dependents = getDependents(tasks, taskId);
    if (dependents.length > 0) {
      const names = dependents.map((t) => `'${t.title}'`).join(', ');
      showToast(
        'Cannot Delete',
        `${names} still depend${dependents.length === 1 ? 's' : ''} on this task. Remove that dependency first.`
      );
      return;
    }

    if (!window.confirm(`Delete '${task.title}'? This can't be undone.`)) {
      return;
    }

    try {
      const res = await Weave.deleteTask(taskId);
      applyServerState(res);
      setDetailsTaskId(null);
    } catch (err) {
      showToast('Could not delete task', errText(err));
    }
  }

  function handleOpenCreate() {
    if (!isLoggedIn) {
      navigate('/login');
      return;
    }
    setEditingTask(null);
    setTaskModalOpen(true);
  }

  function handleOpenEdit(task) {
    setDetailsTaskId(null);
    setEditingTask(task);
    setTaskModalOpen(true);
  }

  function handleLogout() {
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    logout();
    navigate('/login');
  }

  return (
    <AppShell
      activeNav={activeTab}
      onSelectDashboardTab={handleSelectTab}
      searchValue={searchTerm}
      onSearchChange={setSearchTerm}
      showSearch
      tasks={tasks}
      onLogoutClick={handleLogout}
    >
      {/* DASHBOARD VIEW */}
      {activeTab === 'dashboard' && (
        <section>
          <div className="dashboard-header">
            <div>
              <h1 className="page-title">
                {isLoggedIn && displayName ? `${displayName}'s Board` : 'Dashboard'}
              </h1>
              <p className="page-subtitle">
                Manage your tasks and track project progress.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleOpenCreate}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Create Task
            </button>
          </div>

          <PriorityCard
            tasks={tasks}
            currentUserName={displayName}
            visible={isLoggedIn}
            onStartTask={(task) => setDetailsTaskId(task.id)}
          />

          <div className="summary-cards">
            <div className="summary-card">
              <span className="card-label">Total Tasks</span>
              <span className="card-value">{tasks.length}</span>
            </div>
            <div className="summary-card">
              <span className="card-label">To Do</span>
              <span className="card-value">{countByStatus.TODO}</span>
            </div>
            <div className="summary-card">
              <span className="card-label">In Progress</span>
              <span className="card-value">{countByStatus.IN_PROGRESS}</span>
            </div>
            <div className="summary-card">
              <span className="card-label">Done</span>
              <span className="card-value">{countByStatus.DONE}</span>
            </div>
          </div>

          <KanbanBoard
            tasks={tasks}
            searchTerm={searchTerm}
            onMoveTask={handleMoveTask}
            onSelectTask={(task) => setDetailsTaskId(task.id)}
          />

          <div className="activity-section">
            <h2 className="section-title">Recent Activity</h2>
            <div className="activity-list">
              {activities.length === 0 ? (
                <div
                  style={{
                    color: 'var(--text-muted)',
                    fontSize: '0.85rem',
                    padding: '8px 0',
                  }}
                >
                  No recent activities yet. Start by creating a task!
                </div>
              ) : (
                activities.map((act, i) => (
                  <div key={i} className="activity-item">
                    <div className="activity-main">
                      <div className={`activity-icon ${act.icon}`}>
                        {act.symbol}
                      </div>
                      <span className="activity-text">{act.text}</span>
                    </div>
                    <span className="activity-time">{act.time}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      )}

      {/* DEPENDENCIES VIEW */}
      {activeTab === 'dependencies' && (
        <section>
          <div className="dashboard-header">
            <div>
              <h1 className="page-title">Task Dependencies</h1>
              <p className="page-subtitle">
                Visual representation of task prerequisites and locking logic.
              </p>
            </div>
            <Link
              to={board ? `/graph?board=${board._id}` : '/graph'}
              target="_blank"
              rel="noreferrer"
              className="btn btn-secondary btn-sm"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="6" cy="6" r="3" />
                <circle cx="18" cy="18" r="3" />
                <path d="M6 9v12" />
                <path d="M9 6h6a3 3 0 0 1 3 3v6" />
              </svg>
              Full Critical Path Graph ↗
            </Link>
          </div>

          <div
            style={{
              marginBottom: 24,
              padding: 20,
              background: 'var(--bg-card, #fff)',
              borderRadius: 12,
              border: '1px solid var(--border-color)',
            }}
          >
            <DependencyGraphView
              tasks={tasks}
              onSelectTask={(task) => setDetailsTaskId(task.id)}
            />
          </div>

          <div className="dependency-tree-container">
            {tasks.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', textAlign: 'center' }}>
                No tasks created yet.
              </div>
            ) : (
              tasks.map((task) => {
                const locked = isLocked(task, tasks);
                const isDone = task.status === 'DONE';
                const depsText =
                  (task.dependencies || [])
                    .map((dId) => tasks.find((t) => t.id === dId)?.title)
                    .filter(Boolean)
                    .join(', ') || 'None';

                return (
                  <div key={task.id} className="dep-node-row">
                    <div className="dep-node-title">{task.title}</div>
                    <div>
                      {isDone ? (
                        <span className="badge badge-done">✓ DONE</span>
                      ) : locked ? (
                        <span className="badge badge-locked">🔒 LOCKED</span>
                      ) : (
                        <span className="badge badge-ready">🔓 READY</span>
                      )}
                    </div>
                    <div className="dep-arrow">← Prerequisite Tasks:</div>
                    <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                      {depsText}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* ACTIVITY VIEW */}
      {activeTab === 'activity' && (
        <section>
          <div className="dashboard-header">
            <div>
              <h1 className="page-title">Activity</h1>
              <p className="page-subtitle">
                Everything that's happened on this board so far.
              </p>
            </div>
          </div>
          <div className="activity-section">
            <div className="activity-list">
              {activities.length === 0 ? (
                <div
                  style={{
                    color: 'var(--text-muted)',
                    fontSize: '0.85rem',
                    padding: '8px 0',
                  }}
                >
                  No activity yet. Actions like creating, editing, moving, and
                  deleting tasks will show up here.
                </div>
              ) : (
                activities.map((act, i) => (
                  <div key={i} className="activity-item">
                    <div className="activity-main">
                      <div className={`activity-icon ${act.icon}`}>
                        {act.symbol}
                      </div>
                      <span className="activity-text">{act.text}</span>
                    </div>
                    <span className="activity-time">{act.time}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      )}

      <TaskModal
        isOpen={taskModalOpen}
        editingTask={editingTask}
        tasks={tasks}
        defaultAssignee={displayName}
        collaborators={collaboratorNames}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        onSubmit={handleTaskFormSubmit}
      />

      <TaskDetailsModal
        task={detailsTask}
        tasks={tasks}
        onClose={() => setDetailsTaskId(null)}
        onEdit={handleOpenEdit}
        onDelete={handleDeleteTask}
      />

      <ToastContainer toasts={toasts} />
    </AppShell>
  );
}
