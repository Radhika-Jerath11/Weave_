import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { LogoIcon } from '../components/Logo';
import { useAuth } from '../context/useAuth';
import { Weave } from '../services/api';
import '../styles/invite.css';

const INVITE_KEY = 'weaveInviteToken';

export function AcceptInvitePage() {
  const { user, isLoggedIn, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [token] = useState(() => {
    const fromUrl = searchParams.get('token');
    if (fromUrl) {
      sessionStorage.setItem(INVITE_KEY, fromUrl);
      return fromUrl;
    }
    return sessionStorage.getItem(INVITE_KEY);
  });

  const [state, setState] = useState('loading'); // loading | problem | accepted-loggedout | accepted-loggedin | preview | joining | joined
  const [problemInfo, setProblemInfo] = useState({ title: '', msg: '' });
  const [inv, setInv] = useState(null);
  const [joinedBoardName, setJoinedBoardName] = useState('');
  const [accepting, setAccepting] = useState(false);

  // Remove token from URL bar cleanly once stored
  useEffect(() => {
    if (searchParams.get('token')) {
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      if (!token) {
        sessionStorage.removeItem(INVITE_KEY);
        setProblemInfo({
          title: 'Invitation Link Required',
          msg: 'Please open the complete link sent to your email (e.g. /accept-invite?token=...).',
        });
        setState('problem');
        return;
      }

      let preview;
      try {
        preview = await Weave.invitePreview(token);
      } catch (err) {
        if (cancelled) return;
        sessionStorage.removeItem(INVITE_KEY);
        setProblemInfo({
          title: 'Invitation Not Available',
          msg:
            err.status === undefined
              ? 'Unable to reach the Weave server. Please make sure the backend is running.'
              : err.message,
        });
        setState('problem');
        return;
      }

      if (cancelled) return;

      if (preview.state === 'revoked') {
        sessionStorage.removeItem(INVITE_KEY);
        setProblemInfo({
          title: 'Invitation Cancelled',
          msg: 'The board owner has cancelled this invitation link.',
        });
        setState('problem');
        return;
      }

      if (preview.state === 'expired') {
        sessionStorage.removeItem(INVITE_KEY);
        setProblemInfo({
          title: 'Invitation Expired',
          msg: 'This invitation link has expired. Ask the board owner for a new one.',
        });
        setState('problem');
        return;
      }

      setInv(preview);

      if (preview.state === 'accepted') {
        if (!isLoggedIn) {
          setState('accepted-loggedout');
        } else {
          sessionStorage.removeItem(INVITE_KEY);
          setState('accepted-loggedin');
        }
        return;
      }

      setState('preview');
    }

    init();
    return () => {
      cancelled = true;
    };
  }, [token, isLoggedIn]);

  function goAuth(path, email) {
    if (token) sessionStorage.setItem(INVITE_KEY, token);
    if (email) sessionStorage.setItem('weaveHandoffEmail', email);
    navigate(path);
  }

  async function handleAccept() {
    setAccepting(true);
    try {
      const res = await Weave.acceptInvite(token);
      sessionStorage.removeItem(INVITE_KEY);
      Weave.setActiveBoard(res.board._id);
      setJoinedBoardName(res.board.name);
      setState('joined');
      setTimeout(() => {
        navigate('/dashboard');
      }, 1200);
    } catch (err) {
      sessionStorage.removeItem(INVITE_KEY);
      setProblemInfo({
        title: 'Could Not Accept Invitation',
        msg:
          err.status === undefined
            ? 'Server unreachable. Is the backend running?'
            : err.message,
      });
      setState('problem');
    } finally {
      setAccepting(false);
    }
  }

  const initial = inv?.invitedBy
    ? inv.invitedBy.charAt(0).toUpperCase()
    : 'W';

  const emailMismatch =
    isLoggedIn &&
    user &&
    inv &&
    user.email.toLowerCase() !== inv.email.toLowerCase();

  return (
    <div className="invite-page">
      <div className="invite-card">
        <div className="brand-bar">
          <Link to="/" className="brand-logo">
            <span className="logo-badge">
              <LogoIcon size={15} />
            </span>
            Weave
          </Link>
          <span className="tag-pill">Workspace Invite</span>
        </div>

        {state === 'loading' && (
          <div className="loader-state">
            <div className="spinner" />
            <p style={{ fontSize: 14.5, color: 'var(--ink-soft)' }}>
              Verifying invitation link…
            </p>
          </div>
        )}

        {state === 'problem' && (
          <div style={{ textAlign: 'center', padding: '10px 0 6px' }}>
            <div style={{ fontSize: 36, marginBottom: 12 }}>✉️</div>
            <h1 className="invite-title" style={{ fontSize: 22 }}>
              {problemInfo.title}
            </h1>
            <p className="invite-desc">{problemInfo.msg}</p>
            <div className="action-stack" style={{ marginTop: 20 }}>
              <Link className="btn-main" to="/login">
                Sign In to Weave
              </Link>
              <Link className="btn-sub" to="/">
                Go to Homepage
              </Link>
            </div>
          </div>
        )}

        {state === 'accepted-loggedout' && inv && (
          <div style={{ textAlign: 'center' }}>
            <div className="celebrate-icon">✓</div>
            <h1 className="invite-title">Already Accepted</h1>
            <p className="invite-desc">
              This invitation to “{inv.boardName}” was already accepted. Sign in
              to open your board.
            </p>
            <div className="action-stack">
              <button
                type="button"
                className="btn-main"
                onClick={() => goAuth('/login', inv.email)}
              >
                Sign In to Open Board →
              </button>
            </div>
          </div>
        )}

        {state === 'accepted-loggedin' && inv && (
          <div style={{ textAlign: 'center' }}>
            <div className="celebrate-icon">✓</div>
            <h1 className="invite-title">Already a Collaborator</h1>
            <p className="invite-desc">
              You are already a member of <b>{inv.boardName}</b>.
            </p>
            <div className="action-stack">
              <Link className="btn-main" to="/dashboard">
                Open Board Dashboard →
              </Link>
            </div>
          </div>
        )}

        {state === 'joined' && (
          <div style={{ textAlign: 'center', padding: '12px 0' }}>
            <div className="celebrate-icon">🎉</div>
            <h1 className="invite-title">You're in!</h1>
            <p className="invite-desc">
              You are now a collaborator on <b>{joinedBoardName}</b>. Launching
              your board…
            </p>
            <div className="spinner" style={{ marginTop: 10 }} />
          </div>
        )}

        {state === 'preview' && inv && (
          <>
            <div className="inviter-badge">
              <div className="inviter-avatar">{initial}</div>
              <span>
                Invited by <b>{inv.invitedBy}</b>
              </span>
            </div>

            <h1 className="invite-title">Join “{inv.boardName}”</h1>
            <p className="invite-desc">
              You've been invited to collaborate on this board in real time with
              dependency tracking.
            </p>

            <div className="board-preview-box">
              <div className="board-icon">
                <LogoIcon size={22} />
              </div>
              <div className="board-info">
                <div className="board-name">{inv.boardName}</div>
                <div className="board-meta">
                  Shared Team Board • Real-time Sync
                </div>
              </div>
            </div>

            <div className="recipient-box">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                <polyline points="22,6 12,13 2,6" />
              </svg>
              <span>
                Invitation sent to: <strong>{inv.email}</strong>
              </span>
            </div>

            {!isLoggedIn ? (
              <div className="action-stack">
                <button
                  type="button"
                  className="btn-main"
                  onClick={() => goAuth('/login', inv.email)}
                >
                  Sign In to Join Board →
                </button>
                <button
                  type="button"
                  className="btn-sub"
                  onClick={() => goAuth('/signup', inv.email)}
                >
                  Create an Account
                </button>
              </div>
            ) : emailMismatch ? (
              <>
                <div className="alert-banner warn">
                  <div>
                    You are currently signed in as <b>{user.email}</b>, but this
                    invite was issued to <b>{inv.email}</b>.
                  </div>
                </div>
                <div className="action-stack">
                  <button
                    type="button"
                    className="btn-main"
                    onClick={() => {
                      logout();
                      goAuth('/login', inv.email);
                    }}
                  >
                    Switch Account to {inv.email}
                  </button>
                  <Link className="btn-sub" to="/dashboard">
                    Not Now
                  </Link>
                </div>
              </>
            ) : (
              <>
                <div className="alert-banner ok">
                  <div>
                    ✓ Signed in as <b>{user?.email}</b>. Ready to accept!
                  </div>
                </div>
                <div className="action-stack">
                  <button
                    type="button"
                    className="btn-main"
                    disabled={accepting}
                    onClick={handleAccept}
                  >
                    {accepting
                      ? 'Joining board…'
                      : 'Accept Invitation & Open Board →'}
                  </button>
                  <Link
                    className="btn-sub"
                    to="/dashboard"
                    onClick={() => sessionStorage.removeItem(INVITE_KEY)}
                  >
                    Not Now
                  </Link>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
