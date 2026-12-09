import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogoIcon } from '../components/Logo';
import { useAuth } from '../context/useAuth';
import '../styles/auth.css';

const GOOGLE_CLIENT_ID =
  '823744007661-uh1en1q0s4d4kcphkjt7507atqneuacu.apps.googleusercontent.com';

function getPasswordIssues(password) {
  const issues = [];
  if (password.length < 8) issues.push('at least 8 characters');
  if (!/[A-Z]/.test(password)) issues.push('one uppercase letter');
  if (!/[0-9]/.test(password)) issues.push('one number');
  if (!/[!@#$%^&*(),.?":{}|<>_\-+=~`[\]\\;'/]/.test(password)) {
    issues.push('one special character');
  }
  return issues;
}

export function SignupPage() {
  const { signup, googleLogin } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState(
    () => sessionStorage.getItem('weaveHandoffEmail') || ''
  );
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [btnLabel, setBtnLabel] = useState('Create account');
  const [btnUnlocking, setBtnUnlocking] = useState(false);
  const [createdUnlocked, setCreatedUnlocked] = useState(false);
  const [emailShake, setEmailShake] = useState(false);

  const [toast, setToast] = useState({ show: false, message: '', type: 'error' });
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

  const showToast = useCallback((message, type = 'error') => {
    setToast({ show: true, message, type });
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => ({ ...prev, show: false }));
    }, 4500);
  }, []);

  useEffect(() => () => clearTimeout(toastTimerRef.current), []);

  const nameOk = name.trim().length > 1;
  const emailOk = email.trim().length > 3 && email.includes('@');
  const passwordIssues = getPasswordIssues(password);
  const passOk = passwordIssues.length === 0;
  const ready = nameOk && emailOk && passOk;

  function crossNavigate(path) {
    sessionStorage.setItem('weaveCrossNav', '1');
    setExiting(true);
    setTimeout(() => navigate(path), 500);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!ready || submitting) return;

    if (passwordIssues.length > 0) {
      showToast('Password needs ' + passwordIssues.join(', ') + '.', 'error');
      return;
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim();

    setSubmitting(true);
    setBtnLabel('Creating…');

    try {
      await signup(cleanName, cleanEmail, password);
    } catch (err) {
      const offline = err.status === undefined;
      showToast(
        offline
          ? "Can't reach the server — is the backend running?"
          : err.status === 409
            ? 'An account with this email already exists — sign in instead.'
            : err.message,
        'error'
      );
      if (err.status === 409) {
        setEmailShake(true);
        setTimeout(() => setEmailShake(false), 400);
      }
      setBtnLabel('Create account');
      setSubmitting(false);
      return;
    }

    setBtnUnlocking(true);
    showToast(
      'Account created successfully — redirecting to sign in…',
      'success'
    );

    setTimeout(() => {
      setCreatedUnlocked(true);
    }, 350);

    setTimeout(() => {
      sessionStorage.setItem('weaveHandoffEmail', cleanEmail);
      crossNavigate('/login');
    }, 1100);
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

  const brandPanelAnim = exiting
    ? 'cross-exit-toright'
    : enterAnim
      ? 'cross-enter-fromleft'
      : '';
  const formPanelAnim = exiting
    ? 'cross-exit-toleft'
    : enterAnim
      ? 'cross-enter-fromright'
      : '';

  return (
    <div className="auth-page auth-signup">
      <div className="split">
        {/* LEFT: intro panel */}
        <div
          className={`brand-panel ${brandPanelAnim}`.trim()}
          data-side="left"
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
              Every board starts
              <br />
              with one task,
              <br />
              waiting its turn.
            </h1>
            <p className="sub">
              Create your account and start mapping the work — Weave keeps
              dependent tasks locked until what they rely on is done.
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

        {/* RIGHT: signup form panel */}
        <div
          className={`form-panel ${formPanelAnim}`.trim()}
          data-side="right"
        >
          <div className="form-inner">
            <p className="form-heading">Create your account</p>
            <p className="form-sub">Start organizing work that respects order.</p>

            <div className="chain">
              <svg viewBox="0 0 360 64" preserveAspectRatio="none">
                <path
                  className={`seg${nameOk ? ' done' : ''}`}
                  d="M 20 22 L 100 22"
                />
                <path
                  className={`seg${emailOk ? ' done' : ''}`}
                  d="M 120 22 L 200 22"
                />
                <path
                  className={`seg${passOk ? ' done' : ''}`}
                  d="M 220 22 L 300 22"
                />

                <circle
                  className={`node-circle${nameOk ? ' done' : ''}`}
                  cx="10"
                  cy="22"
                  r="12"
                />
                <path
                  className={`check${nameOk ? ' show' : ''}`}
                  d="M5 22 l4 4 l7 -8"
                />
                <text
                  className={`node-label${nameOk ? ' done' : ''}`}
                  x="10"
                  y="46"
                  textAnchor="middle"
                >
                  Name
                </text>

                <circle
                  className={`node-circle${emailOk ? ' done' : ''}`}
                  cx="110"
                  cy="22"
                  r="12"
                />
                <path
                  className={`check${emailOk ? ' show' : ''}`}
                  d="M105 22 l4 4 l7 -8"
                />
                <text
                  className={`node-label${emailOk ? ' done' : ''}`}
                  x="110"
                  y="46"
                  textAnchor="middle"
                >
                  Email
                </text>

                <circle
                  className={`node-circle${passOk ? ' done' : ''}`}
                  cx="210"
                  cy="22"
                  r="12"
                />
                <path
                  className={`check${passOk ? ' show' : ''}`}
                  d="M205 22 l4 4 l7 -8"
                />
                <text
                  className={`node-label${passOk ? ' done' : ''}`}
                  x="210"
                  y="46"
                  textAnchor="middle"
                >
                  Pass
                </text>

                <g transform="translate(310,22)">
                  <path
                    className={`lock-shackle${createdUnlocked ? ' unlocked' : ''}`}
                    d="M -6 -3 v -5 a 6 6 0 0 1 12 0 v 5"
                  />
                  <rect
                    className={`lock-body${createdUnlocked ? ' unlocked' : ''}`}
                    x="-9"
                    y="-3"
                    width="18"
                    height="14"
                    rx="3"
                  />
                </g>
                <text
                  className={`node-label${createdUnlocked ? ' done' : ''}`}
                  x="310"
                  y="46"
                  textAnchor="middle"
                >
                  Create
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

                <label className="first" htmlFor="signupName">
                  Full name
                </label>
                <div className="field">
                  <input
                    type="text"
                    id="signupName"
                    className={nameOk ? 'resolved' : ''}
                    placeholder="Nitika Sharma"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>

                <label htmlFor="signupEmail">Email</label>
                <div className={`field${emailShake ? ' shake' : ''}`}>
                  <input
                    type="email"
                    id="signupEmail"
                    className={emailOk ? 'resolved' : ''}
                    placeholder="you@studio.com"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <label htmlFor="signupPassword">Password</label>
                <div className="field">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="signupPassword"
                    className={passOk ? 'resolved' : ''}
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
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
                  {password.length > 0 && passwordIssues.length > 0 && (
                    <small
                      style={{
                        color: '#A15C43',
                        fontSize: '11.5px',
                        display: 'block',
                        marginTop: 4,
                      }}
                    >
                      Needs: {passwordIssues.join(', ')}
                    </small>
                  )}
                </div>

                <p className="hint">
                  <b>Create account</b> unlocks once name, email and password
                  all resolve.
                </p>

                <button
                  type="submit"
                  className={`primary-btn${ready && !submitting ? ' ready' : ''}${btnUnlocking ? ' unlocking' : ''}`}
                  disabled={!ready || submitting}
                >
                  {btnLabel}
                </button>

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

                <div className="foot">
                  Already on Weave?{' '}
                  <a
                    href="/login"
                    onClick={(e) => {
                      e.preventDefault();
                      crossNavigate('/login');
                    }}
                  >
                    Sign in
                  </a>
                </div>
              </form>
              <div className="shelf" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
