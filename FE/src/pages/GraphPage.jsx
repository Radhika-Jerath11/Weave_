import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { Weave } from '../services/api';
import '../styles/graph.css';

const W = 190;
const H = 58;
const GX = 90;
const GY = 26;
const PAD = 24;

const NEXT_STATUS = {
  todo: 'inprogress',
  inprogress: 'review',
  review: 'done',
  done: 'todo',
};

const FILL = {
  todo: '#F6F1E4',
  inprogress: '#D9DDB8',
  review: '#E8D9A8',
  done: '#A6B382',
};

const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

export function GraphPage() {
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [boardName, setBoardName] = useState('');
  const [tasks, setTasks] = useState([]);
  const [cp, setCp] = useState({ path: [], total: 0 });
  const [statusMsg, setStatusMsg] = useState('Loading…');
  const [toast, setToast] = useState({ show: false, msg: '', kind: 'ok' });

  const toastTimerRef = useRef(null);
  const socketRef = useRef(null);

  const showToast = useCallback((msg, kind = 'ok') => {
    setToast({ show: true, msg, kind });
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => ({ ...prev, show: false }));
    }, 3200);
  }, []);

  useEffect(() => () => clearTimeout(toastTimerRef.current), []);

  useEffect(() => {
    if (!isLoggedIn) {
      navigate('/login', { replace: true });
      return;
    }

    let cancelled = false;

    async function start() {
      let bId = searchParams.get('board');
      if (!bId) {
        const boards = await Weave.listBoards();
        if (!boards || boards.length === 0) {
          if (!cancelled) {
            setStatusMsg('No board yet. Open the dashboard first.');
          }
          return;
        }
        bId = Weave.pickBoard(boards)._id;
      }

      const [b, c] = await Promise.all([
        Weave.getBoard(bId),
        Weave.criticalPath(bId),
      ]);
      if (cancelled) return;

      setBoardName(b.board?.name || '');
      setTasks(b.tasks || []);
      setCp(c || { path: [], total: 0 });
      setStatusMsg('');

      socketRef.current = Weave.subscribe(
        bId,
        async ({ tasks: fresh, event }) => {
          if (cancelled) return;
          setTasks(fresh || []);
          try {
            const nextCp = await Weave.criticalPath(bId);
            if (!cancelled) setCp(nextCp);
          } catch {
            // ignore critical path refresh error
          }
          const names = ((event && event.unlocked) || [])
            .map((id) => fresh.find((t) => t._id === id)?.title)
            .filter(Boolean);
          if (names.length) {
            showToast('Unlocked: ' + names.join(', '), 'ok');
          }
        }
      );
    }

    start().catch((e) => {
      if (!cancelled) {
        showToast(
          e.status === undefined
            ? "Can't reach the server. Is the backend running?"
            : e.message,
          'err'
        );
      }
    });

    return () => {
      cancelled = true;
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [isLoggedIn, navigate, searchParams, showToast]);

  const graphLayout = useMemo(() => {
    const byId = new Map(tasks.map((t) => [t._id, t]));
    const layer = {};
    const getLayer = (t, seen = new Set()) => {
      if (layer[t._id] !== undefined) return layer[t._id];
      if (seen.has(t._id)) return 0;
      seen.add(t._id);
      const deps = (t.dependsOn || []).filter((d) => byId.has(d));
      layer[t._id] = deps.length
        ? 1 + Math.max(...deps.map((d) => getLayer(byId.get(d), seen)))
        : 0;
      return layer[t._id];
    };

    const cols = [];
    tasks.forEach((t) => {
      const lvl = getLayer(t);
      if (!cols[lvl]) cols[lvl] = [];
      cols[lvl].push(t);
    });

    const pos = {};
    cols.forEach((col, c) =>
      col.forEach((t, r) => {
        pos[t._id] = { x: PAD + c * (W + GX), y: PAD + r * (H + GY) };
      })
    );

    const width = Math.max(300, PAD * 2 + cols.length * (W + GX) - GX);
    const height = Math.max(
      140,
      PAD * 2 + Math.max(1, ...cols.map((c) => c.length)) * (H + GY) - GY
    );

    const critNodes = new Set(cp.path || []);
    const critEdges = new Set();
    (cp.path || []).forEach((id, i) => {
      if (i > 0) critEdges.add(cp.path[i - 1] + '>' + id);
    });

    const edges = [];
    tasks.forEach((t) =>
      (t.dependsOn || []).forEach((d) => {
        if (!pos[d] || !pos[t._id]) return;
        edges.push({
          key: `${d}-${t._id}`,
          a: pos[d],
          b: pos[t._id],
          crit: critEdges.has(d + '>' + t._id),
        });
      })
    );

    const critNames = (cp.path || [])
      .map((id) => byId.get(id)?.title)
      .filter(Boolean);

    return { width, height, pos, critNodes, edges, critNames };
  }, [tasks, cp]);

  async function handleNodeClick(t) {
    try {
      await Weave.moveTask(t._id, NEXT_STATUS[t.status] || 'todo');
    } catch (err) {
      showToast(err.message, 'err');
    }
  }

  return (
    <div className="graph-page">
      <header>
        <h1>
          Dependency graph <small>{boardName}</small>
        </h1>
        <Link to="/dashboard">&larr; Back to board</Link>
      </header>

      <div className="summary">
        {statusMsg ? (
          statusMsg
        ) : graphLayout.critNames.length > 0 ? (
          <>
            <b>Critical path:</b> {graphLayout.critNames.join(' → ')}
            <br />
            <b>{cp.total}</b> effort units of work remain on the longest chain.
            Delaying any task on it delays the finish.
          </>
        ) : (
          'Nothing left on the critical path. Every task is done.'
        )}
      </div>

      <div className="legend">
        <span>
          <i style={{ background: '#F6F1E4' }} />
          To do
        </span>
        <span>
          <i style={{ background: '#D9DDB8' }} />
          In progress
        </span>
        <span>
          <i style={{ background: '#E8D9A8' }} />
          Review
        </span>
        <span>
          <i style={{ background: '#A6B382' }} />
          Done
        </span>
        <span>
          <i style={{ background: '#E4DFCB', borderStyle: 'dashed' }} />
          Locked
        </span>
        <span>
          <i style={{ borderColor: 'var(--gold)', background: '#fff' }} />
          On critical path
        </span>
        <span>
          Click a task to advance it. Locked tasks will be refused by the
          server.
        </span>
      </div>

      <div className="canvas">
        <svg
          width={graphLayout.width}
          height={graphLayout.height}
          viewBox={`0 0 ${graphLayout.width} ${graphLayout.height}`}
        >
          <defs>
            <marker
              id="an"
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="7"
              markerHeight="7"
              orient="auto"
            >
              <path d="M0 0L8 4L0 8z" fill="#8B8670" />
            </marker>
            <marker
              id="ac"
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="7"
              markerHeight="7"
              orient="auto"
            >
              <path d="M0 0L8 4L0 8z" fill="#C08A3D" />
            </marker>
          </defs>

          {graphLayout.edges.map((e) => {
            const x1 = e.a.x + W;
            const y1 = e.a.y + H / 2;
            const x2 = e.b.x;
            const y2 = e.b.y + H / 2;
            const mx = (x1 + x2) / 2;
            return (
              <path
                key={e.key}
                d={`M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2 - 6} ${y2}`}
                fill="none"
                stroke={e.crit ? '#C08A3D' : '#8B8670'}
                strokeWidth={e.crit ? 3 : 1.5}
                strokeDasharray={e.crit ? undefined : '5 4'}
                markerEnd={`url(#${e.crit ? 'ac' : 'an'})`}
              />
            );
          })}

          {tasks.map((t) => {
            const p = graphLayout.pos[t._id];
            if (!p) return null;
            const crit = graphLayout.critNodes.has(t._id);
            const sub = t.locked
              ? '🔒 waiting on ' +
                clip((t.blockedBy || []).map((b) => b.title).join(', '), 18)
              : t.status === 'done'
                ? '✓ done'
                : (t.status === 'inprogress'
                    ? 'in progress'
                    : t.status === 'review'
                      ? 'in review'
                      : 'ready') +
                  ' · ' +
                  (t.estimate || 1) +
                  'u';

            return (
              <g
                key={t._id}
                className="node"
                transform={`translate(${p.x},${p.y})`}
                onClick={() => handleNodeClick(t)}
              >
                <rect
                  width={W}
                  height={H}
                  rx="10"
                  fill={t.locked ? '#E4DFCB' : FILL[t.status] || '#F6F1E4'}
                  stroke={crit ? '#C08A3D' : '#4E5C36'}
                  strokeWidth={crit ? 3 : 1.5}
                  strokeDasharray={t.locked ? '5 3' : undefined}
                />
                <text x="14" y="24">
                  {clip(t.title, 24)}
                </text>
                <text className="sub" x="14" y="42">
                  {sub}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div
        className={`graph-toast${toast.show ? ` show ${toast.kind}` : ''}`}
      >
        {toast.msg}
      </div>
    </div>
  );
}
