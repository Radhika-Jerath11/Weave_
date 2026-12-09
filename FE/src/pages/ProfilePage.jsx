import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/useAuth';
import { fromServerTask, toActivityItem, Weave } from '../services/api';
import '../styles/app.css';
import '../styles/profile.css';
import { isLocked } from '../utils/dependencyGraph';
import { Storage } from '../utils/storage';

export function ProfilePage() {
  const { user, isLoggedIn } = useAuth();
  const navigate = useNavigate();

  const [tasks, setTasks] = useState([]);
  const [activities, setActivities] = useState([]);

  useEffect(() => {
    if (!isLoggedIn || !user) {
      navigate('/login', { replace: true });
      return;
    }

    let cancelled = false;
    async function loadProfileData() {
      const localActs = Storage.loadActivities(user);
      try {
        const boards = await Weave.listBoards();
        const picked = Weave.pickBoard(boards) || boards[0];
        if (picked && !cancelled) {
          const boardData = await Weave.getBoard(picked._id);
          if (!cancelled) {
            setTasks((boardData.tasks || []).map(fromServerTask));
            const serverActs = (boardData.activities || []).map(toActivityItem);
            setActivities(
              serverActs.length > 0 ? serverActs.slice(0, 5) : localActs.slice(0, 5)
            );
            return;
          }
        }
      } catch (err) {
        console.error('Could not load tasks', err);
      }
      if (!cancelled) {
        setActivities(localActs.slice(0, 5));
      }
    }

    loadProfileData();
    return () => {
      cancelled = true;
    };
  }, [isLoggedIn, user, navigate]);

  if (!user) return null;

  const total = tasks.length;
  const done = tasks.filter((t) => t.status === 'DONE').length;
  const inProgress = tasks.filter((t) => t.status === 'IN_PROGRESS').length;
  const locked = tasks.filter(
    (t) => t.status !== 'DONE' && isLocked(t, tasks)
  ).length;
  const completionPct = total === 0 ? 0 : Math.round((done / total) * 100);

  const displayName = user.name || user.email.split('@')[0];
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <AppShell activeNav="profile" showBackToBoard showProfileLinkInSidebar>
      <section className="profile-view">
        <div className="profile-header-card">
          <div className="profile-avatar">{initial}</div>
          <div className="profile-header-text">
            <h1 className="profile-name">{displayName}</h1>
            <p className="profile-email">{user.email}</p>
          </div>
        </div>

        <div className="profile-grid">
          <div className="profile-section">
            <h2 className="profile-section-title">Account Information</h2>
            <div className="info-row">
              <span className="info-label">Full Name</span>
              <span className="info-value">{displayName}</span>
            </div>
            <div className="info-row">
              <span className="info-label">Email</span>
              <span className="info-value">{user.email}</span>
            </div>
            <div className="info-row">
              <span className="info-label">Role</span>
              <span className="info-value">Team Member</span>
            </div>
          </div>

          <div className="profile-section">
            <h2 className="profile-section-title">Workspace Activity</h2>
            <div className="info-row">
              <span className="info-label">Total Tasks</span>
              <span className="info-value">{total}</span>
            </div>
            <div className="info-row">
              <span className="info-label">Completed</span>
              <span className="info-value">{done}</span>
            </div>
            <div className="info-row">
              <span className="info-label">In Progress</span>
              <span className="info-value">{inProgress}</span>
            </div>
            <div className="info-row">
              <span className="info-label">Locked</span>
              <span className="info-value">{locked}</span>
            </div>
            <div className="profile-progress">
              <div className="profile-progress-labels">
                <span>Completion</span>
                <span>{completionPct}%</span>
              </div>
              <div className="profile-progress-track">
                <div
                  className="profile-progress-fill"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="profile-section">
          <h2 className="profile-section-title">Recent Activity</h2>
          <div className="profile-activity-list">
            {activities.length === 0 ? (
              <div className="profile-empty">
                No activity yet — create your first task to get started.
              </div>
            ) : (
              activities.map((act, i) => (
                <div key={i} className="profile-activity-item">
                  <div className="profile-activity-icon">{act.symbol}</div>
                  <span className="profile-activity-text">{act.text}</span>
                  <span className="profile-activity-time">{act.time}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </AppShell>
  );
}
