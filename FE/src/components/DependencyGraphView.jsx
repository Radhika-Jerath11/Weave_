import { useMemo, useState } from 'react';
import { isLocked } from '../utils/dependencyGraph';

// Calculate the level of each task based on its dependencies
function computeLevels(tasks) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const cache = new Map();

    // Find the level of a task
  function levelOf(taskId, seen) {
    if (cache.has(taskId)) return cache.get(taskId);
    const nextSeen = seen || new Set();
    if (nextSeen.has(taskId)) return 0;
    nextSeen.add(taskId);

    const task = byId.get(taskId);
    const deps = task && task.dependencies ? task.dependencies : [];
    if (deps.length === 0) {
      cache.set(taskId, 0);
      return 0;
    }
    const maxDepLevel = Math.max(...deps.map((d) => levelOf(d, nextSeen)));
    const lvl = maxDepLevel + 1;
    cache.set(taskId, lvl);
    return lvl;
  }

  tasks.forEach((t) => levelOf(t.id));
  return cache;
}

function statusColor(task, locked) {
  if (task.status === 'DONE') {
    return { fill: '#8B9A6B', stroke: '#6b7a4f', text: '#ffffff' };
  }
  if (locked) {
    return { fill: '#e8ddc7', stroke: '#c9b98f', text: '#6b5d3f' };
  }
  return { fill: '#f5ead1', stroke: '#d9a441', text: '#5a4a24' };
}

export function DependencyGraphView({ tasks, onSelectTask }) {
  const [hoveredId, setHoveredId] = useState(null);

  const layout = useMemo(() => {
    if (!tasks || tasks.length === 0) return null;

    const levels = computeLevels(tasks);
    const byLevel = new Map();
    tasks.forEach((t) => {
      const lvl = levels.get(t.id) || 0;
      if (!byLevel.has(lvl)) byLevel.set(lvl, []);
      byLevel.get(lvl).push(t);
    });

    const maxLevel = Math.max(...Array.from(byLevel.keys()));
    const colWidth = 200;
    const rowHeight = 70;
    const nodeW = 160;
    const nodeH = 48;
    const padding = 30;

    let maxRows = 0;
    byLevel.forEach((arr) => {
      if (arr.length > maxRows) maxRows = arr.length;
    });

    const svgWidth = padding * 2 + (maxLevel + 1) * colWidth;
    const svgHeight = padding * 2 + maxRows * rowHeight;

    const pos = new Map();
    byLevel.forEach((arr, lvl) => {
      arr.forEach((t, i) => {
        pos.set(t.id, {
          x: padding + lvl * colWidth,
          y: padding + i * rowHeight,
          w: nodeW,
          h: nodeH,
        });
      });
    });

    const edges = [];
    tasks.forEach((t) => {
      (t.dependencies || []).forEach((depId) => {
        const from = pos.get(depId);
        const to = pos.get(t.id);
        if (!from || !to) return;
        edges.push({ fromId: depId, toId: t.id, from, to });
      });
    });

    return { svgWidth, svgHeight, pos, edges };
  }, [tasks]);

  const connectedIds = useMemo(() => {
    if (!hoveredId || !layout) return null;
    const set = new Set([hoveredId]);
    layout.edges.forEach((e) => {
      if (e.fromId === hoveredId || e.toId === hoveredId) {
        set.add(e.fromId);
        set.add(e.toId);
      }
    });
    return set;
  }, [hoveredId, layout]);

  if (!layout) {
    return (
      <div
        style={{
          color: 'var(--text-muted)',
          textAlign: 'center',
          padding: 24,
        }}
      >
        No tasks yet — create some to see the dependency graph.
      </div>
    );
  }

  return (
    <>
      <div style={{ overflowX: 'auto' }}>
        <svg
          width={layout.svgWidth}
          height={layout.svgHeight}
          viewBox={`0 0 ${layout.svgWidth} ${layout.svgHeight}`}
        >
          <defs>
            <marker
              id="arrowhead"
              markerWidth="8"
              markerHeight="8"
              refX="7"
              refY="4"
              orient="auto"
            >
              <path d="M0,0 L8,4 L0,8 Z" fill="#b7a888" />
            </marker>
          </defs>

          {layout.edges.map((e, i) => {
            const x1 = e.from.x + e.from.w;
            const y1 = e.from.y + e.from.h / 2;
            const x2 = e.to.x;
            const y2 = e.to.y + e.to.h / 2;
            const midX = (x1 + x2) / 2;
            const d = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;

            const touches =
              hoveredId && (e.fromId === hoveredId || e.toId === hoveredId);
            const dim = hoveredId && !touches;

            return (
              <path
                key={`${e.fromId}-${e.toId}`}
                className={`gv-edge${touches ? ' gv-highlight' : ''}${dim ? ' gv-dim' : ''}`}
                d={d}
                fill="none"
                stroke="#b7a888"
                strokeWidth="1.5"
                markerEnd="url(#arrowhead)"
                pathLength="1"
                style={{
                  strokeDasharray: 1,
                  strokeDashoffset: 1,
                  animation: `gv-draw 0.5s ease forwards ${i * 0.06}s`,
                }}
              />
            );
          })}

          {tasks.map((t) => {
            const p = layout.pos.get(t.id);
            if (!p) return null;
            const locked = isLocked(t, tasks);
            const c = statusColor(t, locked);
            const label =
              t.title.length > 18 ? t.title.slice(0, 16) + '…' : t.title;
            const icon = t.status === 'DONE' ? '✓' : locked ? '🔒' : '🔓';
            const readyClass =
              !locked && t.status !== 'DONE' ? 'gv-node-ready' : '';
            const dimClass =
              connectedIds && !connectedIds.has(t.id) ? 'gv-dim' : '';

            return (
              <g
                key={t.id}
                className={`gv-node ${readyClass} ${dimClass}`.trim()}
                onMouseEnter={() => setHoveredId(t.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => onSelectTask?.(t)}
              >
                <rect
                  className="gv-node-rect"
                  x={p.x}
                  y={p.y}
                  width={p.w}
                  height={p.h}
                  rx="8"
                  fill={c.fill}
                  stroke={c.stroke}
                  strokeWidth="1.5"
                />
                <text
                  x={p.x + 12}
                  y={p.y + p.h / 2 + 5}
                  fontSize="13"
                  fill={c.text}
                  fontFamily="Inter, sans-serif"
                >
                  {icon} {label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div
        style={{
          display: 'flex',
          gap: 16,
          marginTop: 12,
          fontSize: '0.8rem',
          color: 'var(--text-muted)',
        }}
      >
        <span>🔓 Ready</span>
        <span>🔒 Locked</span>
        <span>✓ Done</span>
      </div>
    </>
  );
}
