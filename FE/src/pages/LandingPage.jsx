import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogoIcon } from '../components/Logo';
import { useAuth } from '../context/useAuth';
import '../styles/landing.css';

function spawnLeafBurst(targetEl) {
  if (!targetEl) return;
  const rect = targetEl.getBoundingClientRect();
  const panel = targetEl.closest('.panel') || targetEl.parentElement;
  if (!panel) return;
  const panelRect = panel.getBoundingClientRect();

  const burst = document.createElement('div');
  burst.className = 'leaf-burst';
  burst.style.left = rect.left - panelRect.left + rect.width / 2 + 'px';
  burst.style.top = rect.top - panelRect.top + rect.height / 2 + 'px';
  panel.appendChild(burst);

  const leafCount = 8;
  for (let i = 0; i < leafCount; i++) {
    const leaf = document.createElement('span');
    leaf.className = 'leaf';
    const angle = (Math.PI * 2 * i) / leafCount;
    const dist = 34 + Math.random() * 18;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist;
    leaf.style.setProperty('--dx', dx + 'px');
    leaf.style.setProperty('--dy', dy + 'px');
    if (typeof leaf.animate === 'function') {
      leaf.animate(
        [
          { transform: 'translate(0,0) scale(0.4) rotate(0deg)', opacity: 0 },
          {
            transform: `translate(${dx * 0.4}px,${dy * 0.4}px) scale(1) rotate(90deg)`,
            opacity: 1,
            offset: 0.35,
          },
          {
            transform: `translate(${dx}px,${dy}px) scale(0.7) rotate(180deg)`,
            opacity: 0,
          },
        ],
        { duration: 900, easing: 'ease-out' }
      );
    }
    burst.appendChild(leaf);
  }
  setTimeout(() => burst.remove(), 950);
}

export function LandingPage() {
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();

  const [scrolled, setScrolled] = useState(false);
  const [heroUnlocked, setHeroUnlocked] = useState(false);
  const [heroUnlockingAnim, setHeroUnlockingAnim] = useState(false);

  // Interactive demo states: 'initial' | 'completing' | 'done'
  const [demoStage, setDemoStage] = useState('initial');

  const pageRef = useRef(null);
  const lockedCardRef = useRef(null);
  const demoLockedCardRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const root = pageRef.current;
    if (!root) return;
    const revealEls = root.querySelectorAll('.reveal');
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15 }
    );
    revealEls.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    let timers = [];
    const runLoop = () => {
      setHeroUnlocked(false);
      setHeroUnlockingAnim(false);
      const t1 = setTimeout(() => {
        setHeroUnlocked(true);
        setHeroUnlockingAnim(true);
        spawnLeafBurst(lockedCardRef.current);
        const t2 = setTimeout(() => {
          setHeroUnlockingAnim(false);
        }, 3600);
        timers.push(t2);
      }, 1800);
      timers.push(t1);
    };

    runLoop();
    const interval = setInterval(runLoop, 6200);
    return () => {
      clearInterval(interval);
      timers.forEach(clearTimeout);
    };
  }, []);

  const handleGetStarted = useCallback(
    (e) => {
      e.preventDefault();
      navigate(isLoggedIn ? '/dashboard' : '/signup');
    },
    [isLoggedIn, navigate]
  );

  function handleScrollTo(e, id) {
    e.preventDefault();
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function handleDemoMarkDone() {
    if (demoStage !== 'initial') return;
    setDemoStage('completing');
    spawnLeafBurst(demoLockedCardRef.current);
    setTimeout(() => {
      setDemoStage('done');
    }, 350);
  }

  const demoUnlocked = demoStage !== 'initial';

  return (
    <div className="landing-page" ref={pageRef}>
      <div className="bubble-field">
        <span className="bubble" />
        <span className="bubble" />
        <span className="bubble" />
        <span className="bubble" />
        <span className="bubble" />
        <span className="bubble" />
        <span className="bubble" />
        <span className="bubble" />
      </div>

      <header className={scrolled ? 'scrolled' : ''}>
        <nav>
          <div className="logo">
            <div className="logo-icon">
              <LogoIcon size={18} />
            </div>
            <span className="logo-text">Weave</span>
          </div>
          <div className="nav-links">
            <a href="#how" onClick={(e) => handleScrollTo(e, 'how')}>
              How it works
            </a>
            <a href="#features" onClick={(e) => handleScrollTo(e, 'features')}>
              Features
            </a>
            <a href="#demo" onClick={(e) => handleScrollTo(e, 'demo')}>
              Try it live
            </a>
          </div>
          <div className="nav-right">
            <Link
              to="/login"
              className="btn-ghost btn"
              style={{ border: 'none', padding: '8px 4px' }}
            >
              Sign in
            </Link>
            <a
              href="/signup"
              className="btn btn-primary"
              onClick={handleGetStarted}
            >
              Get Started
            </a>
          </div>
        </nav>
      </header>

      {/* HERO */}
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="stagger">
            <span className="eyebrow">Weave</span>
            <h1>
              Work that <span className="accent">unlocks</span> itself.
            </h1>
            <p className="hero-sub">
              A Kanban board that won't let you skip ahead. Tasks stay locked
              until what they depend on is actually done — so the order of work
              is never a guess.
            </p>
            <div className="hero-ctas">
              <a
                href="/signup"
                className="btn btn-primary lg"
                onClick={handleGetStarted}
              >
                Get Started
              </a>
              <Link to="/login" className="hero-signin">
                Already have an account? <b>Sign in</b>
              </Link>
            </div>
          </div>

          <div className="panel reveal">
            <svg className="growth-line" viewBox="0 0 340 220" fill="none">
              <path
                d="M10 200 L80 160 L150 120 L220 70 L320 20"
                stroke="rgba(245,240,226,0.35)"
                strokeWidth="1.5"
              />
              <circle cx="10" cy="200" r="3" fill="rgba(245,240,226,0.5)" />
              <circle cx="80" cy="160" r="3" fill="rgba(245,240,226,0.5)" />
              <circle cx="150" cy="120" r="3" fill="rgba(245,240,226,0.5)" />
              <circle cx="220" cy="70" r="3" fill="rgba(245,240,226,0.5)" />
              <circle cx="320" cy="20" r="3" fill="rgba(245,240,226,0.5)" />
            </svg>
            <div className="panel-head">
              <div className="panel-title">Sprint Board</div>
              <div className="panel-dot-row">
                <span />
                <span />
                <span />
              </div>
            </div>
            <div className="mini-board">
              <div className="mini-col">
                <div className="mini-col-label">To do</div>
                <div
                  ref={lockedCardRef}
                  className={`mini-card${heroUnlocked ? '' : ' locked'}${heroUnlockingAnim ? ' unlocking' : ''}`}
                >
                  {!heroUnlocked && <span className="lock">🔒</span>} Deploy to
                  staging
                </div>
                <div className="mini-card locked">
                  <span className="lock">🔒</span> Write release notes
                </div>
              </div>
              <div className="mini-col">
                <div className="mini-col-label">In progress</div>
                <div className="mini-card">Design review</div>
              </div>
              <div className="mini-col">
                <div className="mini-col-label">Done</div>
                <div className="mini-card done">
                  <span className="tick">✓</span> API integration
                </div>
                {heroUnlocked && (
                  <div className="mini-card done">
                    <span className="tick">✓</span> Run test suite
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PROBLEM */}
      <section className="problem">
        <div className="wrap problem-inner">
          <div className="problem-visual reveal">
            <div className="chaos-row">
              <span className="chaos-chip">Deploy to prod</span>
              <span className="chaos-arrow">dragged before →</span>
              <span className="chaos-chip">Tests written</span>
            </div>
            <div className="chaos-row">
              <span className="chaos-chip">Launch email sent</span>
              <span className="chaos-arrow">before →</span>
              <span className="chaos-chip">Feature approved</span>
            </div>
            <div className="chaos-row">
              <span className="chaos-chip ok">
                On Weave: blocked, with a reason
              </span>
            </div>
          </div>
          <div className="reveal">
            <span className="eyebrow">The problem</span>
            <h2>
              Most boards let you{' '}
              <span className="accent">drag anything, anywhere.</span>
            </h2>
            <ul className="problem-list">
              <li>
                <span className="mark">1</span>{' '}
                <span>
                  A card moving to "In Progress" doesn't check what it's{' '}
                  <b>waiting on</b> — nothing stops work from starting before
                  its prerequisites are ready.
                </span>
              </li>
              <li>
                <span className="mark">2</span>{' '}
                <span>
                  Teams end up relying on memory, sticky notes, or a Slack
                  message to know what's actually <b>safe to start</b>.
                </span>
              </li>
              <li>
                <span className="mark">3</span>{' '}
                <span>
                  Weave enforces the order for you — a task can't move until
                  what it depends on is marked done.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how">
        <div className="wrap">
          <div className="section-head center">
            <span className="eyebrow">How it works</span>
            <h2>Three steps, one rule.</h2>
            <p>
              Set what a task depends on. Try to jump the line. Watch it open
              the moment it's ready.
            </p>
          </div>
          <div className="steps">
            <div className="step-chain" />
            <div className="step reveal">
              <div className="step-num">1</div>
              <h3>Set dependencies</h3>
              <p>
                Pick which tasks need to finish first, right from a dropdown on
                the card. No separate diagram to maintain.
              </p>
            </div>
            <div className="step reveal">
              <div className="step-num">2</div>
              <h3>Try to jump ahead</h3>
              <p>
                Drag a locked task into "In Progress" and Weave stops it — with
                a plain-language message, not a silent failure.
              </p>
            </div>
            <div className="step reveal">
              <div className="step-num">3</div>
              <h3>Watch it unlock</h3>
              <p>
                Finish the dependency, and every task waiting on it opens up
                automatically — no refresh, no manual re-check.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="features">
        <div className="wrap">
          <div className="section-head center">
            <span className="eyebrow on-dark">Under the hood</span>
            <h2>Built on a real dependency engine.</h2>
            <p>
              Not a visual trick — an actual graph running underneath every
              card.
            </p>
          </div>
          <div className="feature-grid">
            <div className="feature-card reveal">
              <div className="feature-icon">↺</div>
              <h3>Cycle detection</h3>
              <p>
                Rejects dependency chains that loop back on themselves before
                they ever get saved.
              </p>
            </div>
            <div className="feature-card reveal">
              <div className="feature-icon">⇄</div>
              <h3>Lock/unlock propagation</h3>
              <p>
                One status change re-checks every dependent task automatically —
                not just the one you touched.
              </p>
            </div>
            <div className="feature-card reveal">
              <div className="feature-icon">✎</div>
              <h3>Built from scratch</h3>
              <p>
                Native drag-and-drop. No external board library doing the work
                for us.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* LIVE DEMO */}
      <section id="demo">
        <div className="wrap demo-inner">
          <div className="reveal">
            <span className="eyebrow">Try it yourself</span>
            <h2 style={{ fontSize: 32, margin: '14px 0 14px' }}>
              See the lock break, live.
            </h2>
            <p
              style={{
                color: 'var(--ink-soft)',
                fontSize: 15.5,
                lineHeight: 1.65,
              }}
            >
              "Ship v1.2" can't start until "QA sign-off" is done. Mark it done
              below and watch the lock lift — no sign-up needed.
            </p>
          </div>
          <div className="demo-board reveal">
            <div className="demo-col">
              <div className="demo-col-label">To do</div>
              <div
                ref={demoLockedCardRef}
                className={`demo-card${demoUnlocked ? '' : ' locked'}`}
              >
                {demoUnlocked ? (
                  <div>
                    Ship v1.2<small>Ready to start</small>
                  </div>
                ) : (
                  <div>
                    <span className="lockicon">🔒</span> Ship v1.2
                    <small>Waiting on QA sign-off</small>
                  </div>
                )}
              </div>
            </div>
            <div className="demo-col">
              <div className="demo-col-label">In progress</div>
              {demoStage !== 'done' && (
                <div
                  className={`demo-card${demoStage === 'completing' ? ' done' : ''}`}
                >
                  <div>
                    QA sign-off
                    <small>
                      {demoStage === 'completing'
                        ? 'Completed'
                        : 'No dependencies'}
                    </small>
                  </div>
                  <button
                    type="button"
                    className="demo-btn"
                    disabled={demoStage !== 'initial'}
                    onClick={handleDemoMarkDone}
                  >
                    {demoStage === 'initial' ? 'Mark done' : 'Done'}
                  </button>
                </div>
              )}
            </div>
            <div className="demo-col">
              <div className="demo-col-label">Done</div>
              {demoStage === 'done' && (
                <div className="demo-card done">
                  <div>
                    QA sign-off<small>Completed</small>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="wrap">
          <div
            className="demo-note reveal"
            style={
              demoUnlocked
                ? {
                    background: 'rgba(139,154,107,0.16)',
                    borderColor: 'var(--sage-400)',
                  }
                : undefined
            }
          >
            {demoUnlocked
              ? 'Unlocked: "Ship v1.2" no longer depends on anything unfinished — it just moved from locked to available.'
              : 'Click "Mark done" on QA sign-off — Weave will unlock the task that depends on it.'}
          </div>
        </div>
      </section>

      <footer>
        <div className="wrap">
          <div className="footer-cta">
            <h2>Start a board where the order actually holds.</h2>
            <a
              href="/signup"
              className="btn btn-primary lg"
              onClick={handleGetStarted}
            >
              Get Started
            </a>
          </div>
          <div className="footer-bottom">
            <div>
              <Link to="/" className="footer-logo">
                <div className="logo-icon">
                  <LogoIcon size={16} />
                </div>
                <span className="logo-text">Weave</span>
              </Link>
              <div className="footer-tag">
                Dependency-locked task boards, built from scratch.
              </div>
            </div>
            <div className="footer-credit">
              Real-Time Kanban with Dependency-Based Task Locking
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
