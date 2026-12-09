import { io } from 'socket.io-client';

const ORIGIN =
  (typeof window !== 'undefined' &&
    (window.WEAVE_API_URL || localStorage.getItem('weave_api_origin'))) ||
  (typeof window !== 'undefined' &&
  ['localhost', '127.0.0.1'].includes(window.location.hostname)
    ? 'http://localhost:5000'
    : 'https://weave-p5zh.onrender.com');

const API = ORIGIN + '/api';
const TOKEN_KEY = 'weave_token';
const USER_KEY = 'weave_user';
const BOARD_KEY = 'weave_board';

export const STATUS_TO_UI = {
  todo: 'TODO',
  inprogress: 'IN_PROGRESS',
  review: 'REVIEW',
  done: 'DONE',
};

export const STATUS_TO_API = {
  TODO: 'todo',
  IN_PROGRESS: 'inprogress',
  REVIEW: 'review',
  DONE: 'done',
};

let onUnauthorizedHandler = null;

export function setOnUnauthorized(handler) {
  onUnauthorizedHandler = handler;
}

async function request(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) headers.Authorization = 'Bearer ' + token;

  const res = await fetch(API + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) {
    Weave.logout();
    if (onUnauthorizedHandler) onUnauthorizedHandler();
  }
  if (!res.ok) {
    const err = new Error(data.message || 'Request failed');
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

function saveAuth(s) {
  localStorage.setItem(TOKEN_KEY, s.token);
  localStorage.setItem(USER_KEY, JSON.stringify(s.user));
  return s.user;
}

export function timeAgo(d) {
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 45) return 'Just now';
  const m = Math.round(s / 60);
  if (m < 60) return m + ' min ago';
  const h = Math.round(m / 60);
  if (h < 24) return h + ' hr ago';
  return new Date(d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function fromServerTask(t) {
  return {
    id: t._id,
    title: t.title,
    description: t.description || '',
    assignee: t.assignee || '',
    priority: t.priority || 'MEDIUM',
    dueDate: t.dueDate || '',
    status: STATUS_TO_UI[t.status] || 'TODO',
    dependencies: t.dependsOn || [],
    estimate: t.estimate || 1,
    createdAt: t.createdAt,
    completedAt: t.completedAt
      ? new Date(t.completedAt).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        })
      : null,
  };
}

export function toActivityItem(a) {
  return {
    icon: a.icon,
    symbol: a.symbol,
    text: a.text,
    time: timeAgo(a.createdAt),
  };
}

export const Weave = {
  ORIGIN,
  signup: (name, email, password) =>
    request('/auth/signup', {
      method: 'POST',
      body: { name, email, password },
    }).then(saveAuth),

  login: (email, password) =>
    request('/auth/login', {
      method: 'POST',
      body: { email, password },
    }).then(saveAuth),

  googleAuth: (accessToken) =>
    request('/auth/google', {
      method: 'POST',
      body: { accessToken },
    }).then((data) => {
      const user = saveAuth(data);
      sessionStorage.setItem(
        'weaveSession',
        JSON.stringify({ name: user.name, email: user.email })
      );
      return user;
    }),

  logout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(BOARD_KEY);
    sessionStorage.removeItem('weaveSession');
  },

  isLoggedIn: () => !!localStorage.getItem(TOKEN_KEY),

  user: () => {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
    } catch {
      return null;
    }
  },

  pickBoard(boards) {
    if (!boards || boards.length === 0) return null;
    const id = localStorage.getItem(BOARD_KEY);
    const saved = boards.find((b) => b._id === id);
    if (saved) return saved;
    const shared = boards.find((b) => !b.isOwner);
    if (shared) {
      localStorage.setItem(BOARD_KEY, shared._id);
      return shared;
    }
    return boards.find((b) => b.isOwner) || boards[0] || null;
  },

  setActiveBoard: (id) => localStorage.setItem(BOARD_KEY, id),
  clearActiveBoard: () => localStorage.removeItem(BOARD_KEY),

  toUI: fromServerTask,

  // Team collaboration
  inviteMember: (boardId, email) =>
    request(`/boards/${boardId}/invites`, { method: 'POST', body: { email } }),
  revokeInvite: (boardId, inviteId) =>
    request(`/boards/${boardId}/invites/${inviteId}`, { method: 'DELETE' }),
  removeMember: (boardId, userId) =>
    request(`/boards/${boardId}/members/${userId}`, { method: 'DELETE' }),
  invitePreview: (token) =>
    request('/invites/preview?token=' + encodeURIComponent(token)),
  acceptInvite: (token) =>
    request('/invites/accept', { method: 'POST', body: { token } }),
  myPendingInvites: () => request('/invites/my-pending'),
  acceptInviteById: (inviteId) =>
    request(`/invites/${inviteId}/accept-direct`, { method: 'POST' }),

  // Boards
  listBoards: () => request('/boards'),
  createBoard: (name) => request('/boards', { method: 'POST', body: { name } }),
  getBoard: (id) => request('/boards/' + id),
  deleteBoard: (id) => request('/boards/' + id, { method: 'DELETE' }),
  criticalPath: (id) => request(`/boards/${id}/critical-path`),

  // Tasks
  createTask: (boardId, task) =>
    request(`/boards/${boardId}/tasks`, { method: 'POST', body: task }),
  moveTask: (id, status) =>
    request(`/tasks/${id}/status`, { method: 'PUT', body: { status } }),
  setDependencies: (id, dependsOn) =>
    request(`/tasks/${id}/dependencies`, {
      method: 'PUT',
      body: { dependsOn },
    }),
  updateTask: (id, fields) =>
    request('/tasks/' + id, { method: 'PUT', body: fields }),
  deleteTask: (id) => request('/tasks/' + id, { method: 'DELETE' }),

  subscribe(boardId, onUpdate) {
    const socket = io(ORIGIN, {
      auth: { token: localStorage.getItem(TOKEN_KEY) },
    });
    socket.on('connect', () => socket.emit('board:join', boardId));
    socket.on('board:update', onUpdate);
    return socket;
  },
};
