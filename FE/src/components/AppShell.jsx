
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { getOverdueTasks, getTasksDueTomorrow } from '../utils/dueDateNotifier';
import { LogoIcon } from './Logo';

export function AppShell({
  activeNav,
  onSelectDashboardTab,
  searchValue,
  onSearchChange,
  showSearch = false,
  showBackToBoard = false,
  showProfileLinkInSidebar = false,
  tasks = [],
  onLogoutClick,
  children,
}) {
  const { user, isLoggedIn, logout } = useAuth();
  const navigate = useNavigate();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifWrapRef = useRef(null);

  const displayName = user ? user.name || user.email.split('@')[0] : 'Guest';

  const dueNotifications = isLoggedIn
    ? [
        ...getOverdueTasks(tasks).map((t) => ({
          id: `od-${t.id}`,
          icon: 'icon-blocked',
          symbol: '⚠',
          text: `"${t.title}" is overdue`,
        })),
        ...getTasksDueTomorrow(tasks).map((t) => ({
          id: `tm-${t.id}`,
          icon: 'icon-blocked',
          symbol: '⏰',
          text: `"${t.title}" is due tomorrow`,
        })),
      ]
    : [];

  useEffect(() => {
    function handleOutsideClick(e) {
      if (notifWrapRef.current && !notifWrapRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    }

    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, []);

  function handleMenuToggle() {
    if (window.innerWidth <= 768) {
      setMobileOpen((prev) => !prev);
    } else {
      setSidebarCollapsed((prev) => !prev);
    }
  }

  function handleLogout(e) {
    e.preventDefault();

    if (onLogoutClick) {
      onLogoutClick();
    } else {
      logout();
      navigate('/login');
    }
  }

  function handleDashboardSection(e, target) {
    if (onSelectDashboardTab) {
      e.preventDefault();
      onSelectDashboardTab(target);
      setMobileOpen(false);
    } else {
      e.preventDefault();
      navigate(`/dashboard?tab=${target}`);
    }
  }

  return (
    <div className="app-shell">
      <header className="navbar">
        <div className="navbar-left">
          <button
            type="button"
            className="icon-btn menu-toggle"
            aria-label="Toggle Menu"
            onClick={handleMenuToggle}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <Link to="/" className="logo">
            <div className="logo-icon">
              <LogoIcon size={20} />
            </div>
            <span className="logo-text">Weave</span>
          </Link>
        </div>

        {showSearch && (
          <div className="navbar-center">
            <div className="search-bar">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>

              <input
                type="text"
                placeholder="Search tasks..."
                value={searchValue}
                onChange={(e) => onSearchChange?.(e.target.value)}
              />
            </div>
          </div>
        )}

        <div className="navbar-right">
          {showBackToBoard ? (
            <Link to="/dashboard" className="btn btn-secondary btn-sm">
              Back to Board
            </Link>
          ) : !isLoggedIn ? (
            <div className="auth-actions">
              <Link to="/login" className="btn btn-secondary btn-sm">
                Log in
              </Link>
              <Link to="/signup" className="btn btn-primary btn-sm">
                Sign up
              </Link>
            </div>
          ) : (
            <div className="user-logged-in-group">
              <div className="notif-wrap" ref={notifWrapRef}>
                <button
                  type="button"
                  className="icon-btn nav-btn"
                  aria-label="Notifications"
                  onClick={(e) => {
                    e.stopPropagation();
                    setNotifOpen((prev) => !prev);
                  }}
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                  </svg>

                  <span
                    className={`notification-badge${dueNotifications.length === 0 ? ' hidden' : ''}`}
                  />
                </button>

                <div className={`notif-dropdown${notifOpen ? ' open' : ''}`}>
                  <div className="notif-dropdown-header">Notifications</div>

                  <div className="notif-dropdown-list">
                    {dueNotifications.length === 0 ? (
                      <div className="notif-dropdown-empty">
                        No due or overdue tasks right now.
                      </div>
                    ) : (
                      dueNotifications.map((item) => (
                        <div key={item.id} className="activity-item">
                          <div className="activity-main">
                            <div className={`activity-icon ${item.icon}`}>
                              {item.symbol}
                            </div>
                            <span className="activity-text">{item.text}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <Link to="/profile" className="user-profile">
                <div className="avatar">
                  {displayName.charAt(0).toUpperCase()}
                </div>
                <span className="user-name">{displayName}</span>
              </Link>
            </div>
          )}
        </div>
      </header>

      <div className="app-container">
        <aside
          className={`sidebar${sidebarCollapsed ? ' collapsed' : ''}${mobileOpen ? ' mobile-open' : ''}`}
        >
          <nav className="sidebar-nav">
            <ul>
              <li>
                <a
                  href="/dashboard"
                  className={`nav-item${activeNav === 'dashboard' ? ' active' : ''}`}
                  onClick={(e) => handleDashboardSection(e, 'dashboard')}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <rect x="3" y="3" width="7" height="7" />
                    <rect x="14" y="3" width="7" height="7" />
                    <rect x="14" y="14" width="7" height="7" />
                    <rect x="3" y="14" width="7" height="7" />
                  </svg>
                  <span>Dashboard</span>
                </a>
              </li>

              <li>
                <a
                  href="/dashboard?tab=dependencies"
                  className={`nav-item${activeNav === 'dependencies' ? ' active' : ''}`}
                  onClick={(e) => handleDashboardSection(e, 'dependencies')}
                >
                  <svg
                    width="18"
                    height="18"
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
                  <span>Dependencies</span>
                </a>
              </li>

              <li>
                <a
                  href="/dashboard?tab=activity"
                  className={`nav-item${activeNav === 'activity' ? ' active' : ''}`}
                  onClick={(e) => handleDashboardSection(e, 'activity')}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                  </svg>
                  <span>Activity</span>
                </a>
              </li>

              {/* Analytics - Added between Activity and Team */}
              <li>
                <Link
                  to="/analytics"
                  className={`nav-item${activeNav === 'analytics' ? ' active' : ''}`}
                  onClick={() => setMobileOpen(false)}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M3 3v18h18" />
                    <rect x="7" y="12" width="3" height="6" />
                    <rect x="14" y="7" width="3" height="11" />
                  </svg>
                  <span>Analytics</span>
                </Link>
              </li>

              <li>
                <Link
                  to="/team"
                  className={`nav-item${activeNav === 'team' ? ' active' : ''}`}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                  <span>Team</span>
                </Link>
              </li>

              {(showProfileLinkInSidebar || activeNav === 'profile') && (
                <li>
                  <Link
                    to="/profile"
                    className={`nav-item${activeNav === 'profile' ? ' active' : ''}`}
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <circle cx="12" cy="8" r="4" />
                      <path d="M4 21c0-4 4-7 8-7s8 3 8 7" />
                    </svg>
                    <span>Profile</span>
                  </Link>
                </li>
              )}
            </ul>

            <div className="sidebar-divider" />

            {isLoggedIn && (
              <ul>
                <li>
                  <a
                    href="#logout"
                    className="nav-item text-danger"
                    onClick={handleLogout}
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                      <polyline points="16 17 21 12 16 7" />
                      <line x1="21" y1="12" x2="9" y2="12" />
                    </svg>
                    <span>Logout</span>
                  </a>
                </li>
              </ul>
            )}
          </nav>
        </aside>

        <main className={`main-content${sidebarCollapsed ? ' expanded' : ''}`}>
          {children}
        </main>
      </div>
    </div>
  );
}
