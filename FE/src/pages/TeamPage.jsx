import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { InviteModal } from '../components/InviteModal';
import { ToastContainer } from '../components/ToastContainer';
import { useAuth } from '../context/useAuth';
import { useToasts } from '../hooks/useToasts';
import { fromServerTask, Weave } from '../services/api';
import '../styles/app.css';
import '../styles/team.css';
import { isLocked } from '../utils/dependencyGraph';

const errText = (err) =>
  err.status === undefined
    ? "Can't reach the server. Is the backend running?"
    : err.message;

async function copyTextToClipboard(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fallback below
    }
  }
  const input = document.createElement('textarea');
  input.value = text;
  document.body.appendChild(input);
  input.select();
  document.execCommand('copy');
  input.remove();
  return true;
}

export function TeamPage() {
  const { user, isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const { toasts, showToast } = useToasts(4500);

  const [board, setBoard] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [invites, setInvites] = useState([]);
  const [allBoards, setAllBoards] = useState([]);
  const [myPending, setMyPending] = useState([]);
  const [boardId, setBoardId] = useState(null);
  const [loaded, setLoaded] = useState(false);

  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [acceptingId, setAcceptingId] = useState(null);
  const [copiedEmail, setCopiedEmail] = useState(null);

  const socketRef = useRef(null);

  const loadData = useCallback(async () => {
    try {
      const boards = await Weave.listBoards();
      setAllBoards(boards || []);

      let pending = [];
      try {
        pending = await Weave.myPendingInvites();
      } catch {
        pending = [];
      }
      setMyPending(pending || []);

      if (!boards || boards.length === 0) {
        setBoard(null);
        setTasks([]);
        setInvites([]);
        setBoardId(null);
        setLoaded(true);
        return;
      }

      const pickedId = Weave.pickBoard(boards)._id;
      setBoardId(pickedId);

      const data = await Weave.getBoard(pickedId);
      setBoard(data.board);
      setTasks((data.tasks || []).map(fromServerTask));
      setInvites(data.invites || []);
      setLoaded(true);
    } catch (err) {
      console.error('Failed to load team data', err);
      showToast('Could not load team data', errText(err));
      setLoaded(true);
    }
  }, [showToast]);

  useEffect(() => {
    if (!isLoggedIn || !user) {
      navigate('/login', { replace: true });
      return;
    }
    const t = setTimeout(() => {
      loadData();
    }, 0);
    return () => clearTimeout(t);
  }, [isLoggedIn, user, navigate, loadData]);

  useEffect(() => {
    if (!boardId) return;
    if (socketRef.current) {
      socketRef.current.disconnect();
    }
    socketRef.current = Weave.subscribe(boardId, () => {
      loadData();
    });
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [boardId, loadData]);

  const resolveAssigneeName = useCallback(
    (rawName) => {
      const clean = (rawName || '').trim();
      if (!clean || clean.toLowerCase() === 'unassigned') return 'Unassigned';

      const collaborators = [board?.owner, ...(board?.members || [])].filter(
        Boolean
      );
      const lower = clean.toLowerCase();

      const exact = collaborators.find(
        (c) => c.name && c.name.trim().toLowerCase() === lower
      );
      if (exact) return exact.name;

      const firstNameMatch = collaborators.find(
        (c) =>
          c.name && c.name.trim().toLowerCase().split(/\s+/)[0] === lower
      );
      if (firstNameMatch) return firstNameMatch.name;

      const emailPrefixMatch = collaborators.find(
        (c) => c.email && c.email.split('@')[0].toLowerCase() === lower
      );
      if (emailPrefixMatch) {
        return emailPrefixMatch.name || emailPrefixMatch.email;
      }

      return clean;
    },
    [board]
  );

  const assigneeGroups = useMemo(() => {
    const groups = new Map();
    tasks.forEach((t) => {
      const name = resolveAssigneeName(t.assignee);
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push(t);
    });
    return Array.from(groups.entries());
  }, [tasks, resolveAssigneeName]);

  async function handleAcceptPending(invId) {
    setAcceptingId(invId);
    try {
      const res = await Weave.acceptInviteById(invId);
      Weave.setActiveBoard(res.board._id);
      showToast('Invitation Accepted', `You joined "${res.board.name}"!`);
      await loadData();
    } catch (err) {
      showToast('Could not accept', errText(err));
    } finally {
      setAcceptingId(null);
    }
  }

  async function handleSwitchBoard(newBoardId) {
    Weave.setActiveBoard(newBoardId);
    await loadData();
  }

  async function handleRemoveMember(memberId, mName, isSelf) {
    const confirmed = window.confirm(
      isSelf ? `Leave "${board.name}"?` : `Remove ${mName} from this board?`
    );
    if (!confirmed) return;

    try {
      await Weave.removeMember(boardId, memberId);
      if (isSelf) {
        Weave.clearActiveBoard();
        await loadData();
        return;
      }
      showToast('Member removed', `${mName} was removed from the board.`);
      await loadData();
    } catch (err) {
      showToast('Could not remove member', errText(err));
    }
  }

  async function handleCopyPendingLink(email) {
    try {
      const res = await Weave.inviteMember(boardId, email);
      const link = res.link || res.devLink;
      if (link) {
        await copyTextToClipboard(link);
        setCopiedEmail(email);
        showToast(
          'Invite Link Copied',
          `Copied direct link for ${email} to clipboard!`
        );
        setTimeout(() => setCopiedEmail(null), 2500);
      } else {
        showToast('Invite Created', 'Link ready, but clipboard write failed.');
      }
    } catch (err) {
      showToast('Failed to get link', errText(err));
    }
  }

  async function handleRevokeInvite(inviteId, email) {
    if (
      !window.confirm(
        `Cancel the invitation to ${email}? Their link will stop working.`
      )
    ) {
      return;
    }
    try {
      await Weave.revokeInvite(boardId, inviteId);
      showToast(
        'Invitation cancelled',
        `The link sent to ${email} no longer works.`
      );
      await loadData();
    } catch (err) {
      showToast('Could not cancel invitation', errText(err));
    }
  }

  async function handleInviteSubmit(email) {
    const res = await Weave.inviteMember(boardId, email);
    if (res.emailSent) {
      showToast('Invitation sent', `We emailed an invite link to ${email}.`);
    } else {
      showToast('Invitation created', `Invite link ready for ${email}.`);
    }
    await loadData();
    return res;
  }

  const owner = board?.owner || {};
  const members = board?.members || [];
  const isOwner = !!board?.isOwner;
  const ownerName = owner.name || owner.email || 'Owner';

  return (
    <AppShell activeNav="team" showBackToBoard showProfileLinkInSidebar>
      <section className="team-view">
        <div className="dashboard-header">
          <div>
            <h1 className="page-title">Team Collaboration</h1>
            <p className="page-subtitle">
              Collaborate in real time and track task progress per assignee.
            </p>
          </div>
        </div>

        {/* Incoming Pending Invites */}
        {myPending.map((inv) => (
          <div key={inv._id} className="pending-invite-banner">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  background: '#C08A3D',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 17,
                  flexShrink: 0,
                }}
              >
                📩
              </div>
              <div>
                <div
                  style={{ fontWeight: 700, color: '#3A2D16', fontSize: 14.5 }}
                >
                  Pending Team Invitation
                </div>
                <div style={{ fontSize: 13, color: '#6B5A38', marginTop: 2 }}>
                  <b>{inv.invitedBy}</b> invited you to collaborate on the board{' '}
                  <b>“{inv.boardName}”</b>.
                </div>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={acceptingId === inv._id}
              onClick={() => handleAcceptPending(inv._id)}
              style={{
                padding: '9px 18px',
                fontWeight: 600,
                whiteSpace: 'nowrap',
                background: '#4E5C36',
                color: '#F6F1E4',
                border: 'none',
                borderRadius: 8,
              }}
            >
              {acceptingId === inv._id ? 'Joining…' : 'Accept & Join Board →'}
            </button>
          </div>
        ))}

        {loaded && allBoards.length === 0 ? (
          <div className="team-empty">
            You don't have a board yet. Open the dashboard first to create one.
          </div>
        ) : (
          board && (
            <>
              {/* Board Switcher */}
              {allBoards.length >= 2 && (
                <div className="board-members-section">
                  <div className="board-members-header">
                    <div>
                      <h2 className="board-members-title">Your boards</h2>
                      <p
                        style={{
                          fontSize: '0.8rem',
                          color: 'var(--t-ink-soft)',
                          marginTop: 2,
                        }}
                      >
                        Choose which board the dashboard, team and graph pages
                        show
                      </p>
                    </div>
                  </div>
                  <div
                    className="members-list"
                    style={{ gap: 8, flexWrap: 'wrap' }}
                  >
                    {allBoards.map((b) => (
                      <button
                        key={b._id}
                        type="button"
                        className={`btn ${b._id === boardId ? 'btn-primary' : 'btn-secondary'} btn-sm`}
                        onClick={() => handleSwitchBoard(b._id)}
                      >
                        {b.name}
                        {b.isOwner ? '' : ' (shared with you)'}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Board Collaborators */}
              <div className="board-members-section">
                <div className="board-members-header">
                  <div>
                    <h2 className="board-members-title">
                      Board Collaborators ({1 + members.length})
                    </h2>
                    <p
                      style={{
                        fontSize: '0.8rem',
                        color: 'var(--t-ink-soft)',
                        marginTop: 2,
                      }}
                    >
                      Users who have real-time access to this Kanban board
                    </p>
                  </div>
                  {isOwner ? (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => setInviteModalOpen(true)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                      >
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                      </svg>
                      Invite Member
                    </button>
                  ) : (
                    <span
                      style={{
                        fontSize: '0.8rem',
                        color: 'var(--t-ink-soft)',
                        fontStyle: 'italic',
                      }}
                    >
                      Member of {board.name}
                    </span>
                  )}
                </div>

                <div className="members-list">
                  {/* Owner */}
                  <div className="member-pill">
                    <div className="avatar">
                      {ownerName.charAt(0).toUpperCase()}
                    </div>
                    <div className="member-pill-info">
                      <span className="member-pill-name">
                        {ownerName}{' '}
                        <span className="role-badge role-owner">Owner</span>
                      </span>
                      <span className="member-pill-email">
                        {owner.email || ''}
                      </span>
                    </div>
                  </div>

                  {/* Members */}
                  {members.map((m) => {
                    const mName =
                      m.name || (m.email ? m.email.split('@')[0] : 'Member');
                    const isMe = String(m._id) === String(user?.id);
                    return (
                      <div key={m._id} className="member-pill">
                        <div className="avatar">
                          {mName.charAt(0).toUpperCase()}
                        </div>
                        <div className="member-pill-info">
                          <span className="member-pill-name">
                            {mName}{' '}
                            <span className="role-badge role-member">
                              Member
                            </span>
                          </span>
                          <span className="member-pill-email">
                            {m.email || ''}
                          </span>
                        </div>
                        {(isOwner || isMe) && (
                          <button
                            type="button"
                            className="remove-member-btn"
                            title={isMe ? 'Leave board' : 'Remove member'}
                            onClick={() =>
                              handleRemoveMember(m._id, mName, isMe)
                            }
                          >
                            &times;
                          </button>
                        )}
                      </div>
                    );
                  })}

                  {/* Pending Invites (owner only) */}
                  {(isOwner ? invites : []).map((i) => (
                    <div
                      key={i._id}
                      className="member-pill"
                      style={{ borderStyle: 'dashed' }}
                    >
                      <div className="avatar">&#9993;</div>
                      <div className="member-pill-info" style={{ flex: 1 }}>
                        <span className="member-pill-name">
                          {i.email}{' '}
                          <span
                            className="role-badge"
                            style={{ background: '#F1E3C8', color: '#8A5A1C' }}
                          >
                            Pending
                          </span>
                        </span>
                        <span className="member-pill-email">
                          Invite sent{' '}
                          {new Date(i.createdAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                          })}
                          . Waiting for them to accept.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyPendingLink(i.email)}
                        style={{
                          background: '#4E5C36',
                          color: '#F6F1E4',
                          border: 'none',
                          borderRadius: 6,
                          padding: '5px 10px',
                          fontSize: '11.5px',
                          fontWeight: 600,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          marginRight: 6,
                        }}
                        title="Copy direct invitation link"
                      >
                        {copiedEmail === i.email ? 'Copied!' : 'Copy Link'}
                      </button>
                      <button
                        type="button"
                        className="remove-member-btn"
                        title="Cancel invitation"
                        onClick={() => handleRevokeInvite(i._id, i.email)}
                      >
                        &times;
                      </button>
                    </div>
                  ))}

                  {members.length === 0 &&
                    (!isOwner || invites.length === 0) && (
                      <span
                        style={{
                          fontSize: '0.85rem',
                          color: 'var(--t-ink-soft)',
                          padding: '6px 0',
                        }}
                      >
                        No other members invited yet.
                      </span>
                    )}
                </div>
              </div>

              <div className="team-notice">
                <strong>Task Assignments:</strong> Assign tasks to any
                collaborator using the "Assigned To" field on the dashboard.
              </div>

              <h2
                style={{
                  fontFamily: "'Fraunces', serif",
                  fontSize: '1.2rem',
                  marginBottom: 14,
                  color: 'var(--t-ink)',
                }}
              >
                Task Breakdown by Assignee
              </h2>

              <div className="team-grid">
                {assigneeGroups.length === 0 ? (
                  <div className="team-empty">
                    No tasks yet. Assign a task to someone to see them here.
                  </div>
                ) : (
                  assigneeGroups.map(([name, memberTasks]) => {
                    const total = memberTasks.length;
                    const done = memberTasks.filter(
                      (t) => t.status === 'DONE'
                    ).length;
                    const lockedCount = memberTasks.filter(
                      (t) => t.status !== 'DONE' && isLocked(t, tasks)
                    ).length;
                    const pct =
                      total === 0 ? 0 : Math.round((done / total) * 100);
                    const initial = (name.charAt(0) || '?').toUpperCase();

                    return (
                      <div key={name} className="member-card">
                        <div className="member-header">
                          <div className="member-avatar">{initial}</div>
                          <div>
                            <div className="member-name">{name}</div>
                            <div className="member-sub">
                              {total} task{total === 1 ? '' : 's'} assigned
                            </div>
                          </div>
                        </div>
                        <div className="member-stats">
                          <div className="member-stat">
                            <span className="member-stat-value">{done}</span>
                            <span className="member-stat-label">Done</span>
                          </div>
                          <div className="member-stat">
                            <span className="member-stat-value">
                              {total - done}
                            </span>
                            <span className="member-stat-label">Open</span>
                          </div>
                          <div className="member-stat">
                            <span className="member-stat-value">
                              {lockedCount}
                            </span>
                            <span className="member-stat-label">Locked</span>
                          </div>
                        </div>
                        <div className="member-progress-track">
                          <div
                            className="member-progress-fill"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="member-progress-pct">
                          {pct}% complete
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )
        )}
      </section>

      <InviteModal
        isOpen={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        onInvite={handleInviteSubmit}
        onCopyLink={async (link) => {
          await copyTextToClipboard(link);
          showToast('Copied to Clipboard', 'Invite link copied successfully!');
        }}
      />

      <ToastContainer toasts={toasts} />
    </AppShell>
  );
}
