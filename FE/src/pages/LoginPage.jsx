import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogoIcon } from '../components/Logo';
import { useAuth } from '../context/useAuth';
import { Weave } from '../services/api';
import '../styles/auth.css';

const GOOGLE_CLIENT_ID =
  '823744007661-uh1en1q0s4d4kcphkjt7507atqneuacu.apps.googleusercontent.com';

export function LoginPage() {
  const { isLoggedIn, login, googleLogin } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState(
    () => sessionStorage.getItem('weaveHandoffEmail') || ''
  );
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [subText] = useState(() =>
    sessionStorage.getItem('weaveInviteToken')
      ? 'Sign in to accept your board invitation.'
      : "Sign in to see what's unlocked."
  );

  const [btnLabel, setBtnLabel] = useState('Sign in');
  const [btnUnlocking, setBtnUnlocking] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [signDone, setSignDone] = useState(false);
  const [boardUnlocked, setBoardUnlocked] = useState(false);
  const [emailShake, setEmailShake] = useState(false);

  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [googleLabel, setGoogleLabel] = useState('Continue with Google');
  const [googleBusy, setGoogleBusy] = useState(false);

  const [enterAnim] = useState(() => {
    if (sessionStorage.getItem('weaveCrossNav')) {
      sessionStorage.removeItem('weaveCrossNav');
      return true;
    }
    return false;
  });
  const [exiting, setExiting] = useState(false);

  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ show: true, message, type });
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => ({ ...prev, show: false }));
    }, 4500);
  }, []);

  useEffect(() => () => clearTimeout(toastTimerRef.current), []);

  useEffect(() => {
    if (isLoggedIn) {
      const pendingInvite = sessionStorage.getItem('weaveInviteToken');
      navigate(pendingInvite ? '/accept-invite' : '/dashboard', { replace: true });
      return;
    }

    sessionStorage.removeItem('weaveSession');
    const pendingInvite = sessionStorage.getItem('weaveInviteToken');
    const handoff = sessionStorage.getItem('weaveHandoffEmail');

    if (handoff) {
      sessionStorage.removeItem('weaveHandoffEmail');
      if (!pendingInvite) {
        const t1 = setTimeout(() => {
          showToast(
            `Account created for ${handoff} — sign in below.`,
            'success'
          );
        }, 550);
        return () => clearTimeout(t1);
      }
    }
  }, [isLoggedIn, navigate, showToast]);

  const emailOk = email.trim().length > 3 && email.includes('@');
  const passOk = password.length >= 4;
  const ready = emailOk && passOk;

  function crossNavigate(path) {
    sessionStorage.setItem('weaveCrossNav', '1');
    setExiting(true);
    setTimeout(() => navigate(path), 500);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!ready || submitting) return;

    setSubmitting(true);
    setBtnLabel('Signing in…');

    try {
      await login(email.trim(), password);
    } catch (err) {
      const offline = err.status === undefined;
      showToast(
        offline
          ? "Can't reach the server — is the backend running?"
          : err.message,
        'error'
      );
      if (!offline) {
        setEmailShake(true);
        setTimeout(() => setEmailShake(false), 400);
      }
      setBtnLabel('Sign in');
      setSubmitting(false);
      return;
    }

    setSignDone(true);
    setBtnUnlocking(true);
    setBtnLabel('Unlocking…');

    setTimeout(() => {
      setBoardUnlocked(true);
      setBtnLabel('Welcome back');
    }, 400);

    setTimeout(async () => {
      const pendingInvite = sessionStorage.getItem('weaveInviteToken');
      if (pendingInvite) {
        try {
          setBtnLabel('Joining board…');
          const acceptRes = await Weave.acceptInvite(pendingInvite);
          sessionStorage.removeItem('weaveInviteToken');
          Weave.setActiveBoard(acceptRes.board._id);
          setBtnLabel('Welcome in!');
          showToast(`Joined "${acceptRes.board.name}"! Opening board…`, 'success');
          setTimeout(() => crossNavigate('/dashboard'), 900);
          return;
        } catch {
          crossNavigate('/accept-invite');
          return;
        }
      }

      try {
        const myInvites = await Weave.myPendingInvites();
        if (myInvites && myInvites.length > 0) {
          setBtnLabel('Joining board…');
          const accepted = await Weave.acceptInviteById(myInvites[0]._id);
          Weave.setActiveBoard(accepted.board._id);
          setBtnLabel('Welcome in!');
          showToast(`Joined "${accepted.board.name}"! Opening board…`, 'success');
          setTimeout(() => crossNavigate('/dashboard'), 900);
          return;
        }
      } catch (err) {
        console.warn('Pending invite check failed', err);
      }

      crossNavigate('/dashboard');
    }, 1050);
  }

  function handleGoogleClick() {
    if (!window.google || !window.google.accounts) {
      showToast(
        "Couldn't load Google. Check your internet connection and try again.",
        'error'
      );
      return;
    }
    setGoogleBusy(true);
    setGoogleLabel('Opening Google…');
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: 'openid email profile',
      callback: async (resp) => {
        if (resp.error || !resp.access_token) {
          showToast('Google sign-in was cancelled.', 'error');
          setGoogleBusy(false);
          setGoogleLabel('Continue with Google');
          return;
        }
        setGoogleLabel('Signing you in…');
        try {
          await googleLogin(resp.access_token);
          setGoogleLabel('Welcome to Weave');
          setTimeout(() => crossNavigate('/dashboard'), 400);
        } catch (err) {
          showToast(
            err instanceof TypeError
              ? "Can't reach the server — is the backend running?"
              : err.message,
            'error'
          );
          setGoogleBusy(false);
          setGoogleLabel('Continue with Google');
        }
      },
      error_callback: () => {
        setGoogleBusy(false);
        setGoogleLabel('Continue with Google');
      },
    });
    client.requestAccessToken({ prompt: 'select_account' });
  }

  const formPanelAnim = exiting
    ? 'cross-exit-toright'
    : enterAnim
      ? 'cross-enter-fromleft'
      : '';
  const brandPanelAnim = exiting
    ? 'cross-exit-toleft'
    : enterAnim
      ? 'cross-enter-fromright'
      : '';

  return (
    <div className="auth-page auth-login">
      <div className="split">
        {/* LEFT: sign-in form */}
        <div className={`form-panel ${formPanelAnim}`.trim()} data-side="left">
          <div className="form-inner">
            <p className="form-heading">Welcome back</p>
            <p className="form-sub">{subText}</p>

            <div className="chain">
              <svg viewBox="0 0 360 64" preserveAspectRatio="none">
                <path
                  className={`seg${emailOk ? ' done' : ''}`}
                  d="M 40 22 L 140 22"
                />
                <path
                  className={`seg${passOk ? ' done' : ''}`}
                  d="M 160 22 L 250 22"
                />
                <path
                  className={`seg${signDone ? ' done' : ''}`}
                  d="M 270 22 L 320 22"
                />

                <circle
                  className={`node-circle${emailOk ? ' done' : ''}`}
                  cx="30"
                  cy="22"
                  r="12"
                />
                <path
                  className={`check${emailOk ? ' show' : ''}`}
                  d="M25 22 l4 4 l7 -8"
                />
                <text
                  className={`node-label${emailOk ? ' done' : ''}`}
                  x="30"
                  y="46"
                  textAnchor="middle"
                >
                  Email
                </text>

                <circle
                  className={`node-circle${passOk ? ' done' : ''}`}
                  cx="150"
                  cy="22"
                  r="12"
                />
                <path
                  className={`check${passOk ? ' show' : ''}`}
                  d="M145 22 l4 4 l7 -8"
                />
                <text
                  className={`node-label${passOk ? ' done' : ''}`}
                  x="150"
                  y="46"
                  textAnchor="middle"
                >
                  Pass
                </text>

                <circle
                  className={`node-circle${signDone ? ' done' : ''}${ready && !signDone ? ' active-pulse' : ''}`}
                  cx="260"
                  cy="22"
                  r="12"
                />
                <path
                  className={`check${signDone ? ' show' : ''}`}
                  d="M255 22 l4 4 l7 -8"
                />
                <text
                  className={`node-label${signDone ? ' done' : ''}`}
                  x="260"
                  y="46"
                  textAnchor="middle"
                >
                  Sign in
                </text>

                <g transform="translate(330,22)">
                  <path
                    className={`lock-shackle${boardUnlocked ? ' unlocked' : ''}`}
                    d="M -6 -3 v -5 a 6 6 0 0 1 12 0 v 5"
                  />
                  <rect
                    className={`lock-body${boardUnlocked ? ' unlocked' : ''}`}
                    x="-9"
                    y="-3"
                    width="18"
                    height="14"
                    rx="3"
                  />
                </g>
                <text
                  className={`node-label${boardUnlocked ? ' done' : ''}`}
                  x="330"
                  y="46"
                  textAnchor="middle"
                >
                  Board
                </text>
              </svg>
            </div>

            <div className="card-wrap">
              <form className="card" onSubmit={handleSubmit} noValidate>
                <div
                  className={`toast${toast.show ? ' show' : ''}${toast.type === 'error' ? ' toast-error' : ''}`}
                >
                  <svg
                    className="icon-check"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <path
                      d="M5 13l4 4L19 7"
                      stroke="#4B4E30"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <svg
                    className="icon-error"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <circle
                      cx="12"
                      cy="12"
                      r="9"
                      stroke="#A15C43"
                      strokeWidth="2"
                    />
                    <path
                      d="M12 8v5"
                      stroke="#A15C43"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                    <circle cx="12" cy="16" r="1" fill="#A15C43" />
                  </svg>
                  <span>{toast.message}</span>
                </div>

                <label className="first" htmlFor="loginEmail">
                  Email
                </label>
                <div className={`field${emailShake ? ' shake' : ''}`}>
                  <input
                    type="email"
                    id="loginEmail"
                    className={emailOk ? 'resolved' : ''}
                    placeholder="you@studio.com"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <label htmlFor="loginPassword">Password</label>
                <div className="field">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="loginPassword"
                    className={passOk ? 'resolved' : ''}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="toggle-vis"
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>

                <p className="hint">
                  <b>Sign in</b> unlocks once both fields above resolve — same as
                  a task waiting on its dependencies.
                </p>

                <div className="row-between">
                  <label className="remember">
                    <input
                      type="checkbox"
                      style={{ width: 'auto' }}
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    Remember me
                  </label>
                  <a href="#forgot" onClick={(e) => e.preventDefault()}>
                    Forgot password?
                  </a>
                </div>

                <div className="divider-or">
                  <span>or</span>
                </div>

                <button
                  type="button"
                  className="google-btn"
                  disabled={googleBusy}
                  onClick={handleGoogleClick}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 48 48"
                    aria-hidden="true"
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                  <span>{googleLabel}</span>
                </button>

                <button
                  type="submit"
                  className={`primary-btn${ready && !submitting ? ' ready' : ''}${btnUnlocking ? ' unlocking' : ''}`}
                  disabled={!ready || submitting}
                >
                  {btnLabel}
                </button>

                <div className="foot">
                  New to Weave?{' '}
                  <a
                    href="/signup"
                    onClick={(e) => {
                      e.preventDefault();
                      crossNavigate('/signup');
                    }}
                  >
                    Create an account
                  </a>
                </div>
              </form>
              <div className="shelf" />
            </div>
          </div>
        </div>

        {/* RIGHT: intro / green node-graph panel */}
        <div
          className={`brand-panel ${brandPanelAnim}`.trim()}
          data-side="right"
        >
          <Link
            to="/"
            className="logo"
            style={{ textDecoration: 'none', color: 'inherit' }}
          >
            <div className="logo-icon">
              <LogoIcon size={18} />
            </div>
            <span className="logo-text">Weave</span>
          </Link>

          <div className="intro-copy">
            <h1>
              Pick up right where
              <br />
              the chain left off.
            </h1>
            <p className="sub">
              Sign in to see what's unlocked — Weave keeps dependent tasks
              waiting until what they rely on is done.
            </p>
          </div>

          <div className="graph-wrap">
            <svg
              viewBox="0 0 640 460"
              width="100%"
              height="100%"
              preserveAspectRatio="xMidYMax meet"
            >
              <path
                className="graph-path"
                d="M 40,40 C 140,90 150,190 260,230 C 360,266 380,330 460,350 C 530,368 580,380 620,392"
              />
              <circle className="node n1" cx="40" cy="40" r="8" />
              <circle className="node n2" cx="185" cy="150" r="8" />
              <circle className="node n3" cx="300" cy="255" r="8" />
              <circle className="node n4" cx="440" cy="335" r="8" />
              <circle className="node n5" cx="620" cy="392" r="10" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
