# Weave Frontend (`FE`)

The React + Vite single-page application for **Weave** — a real-time collaborative Kanban board with dependency-based task locking.

🌐 **Live App:** https://weave-murex-three.vercel.app/

---

## Tech Stack

- **React 19** (`react`, `react-dom`)
- **Vite 8** (`vite`, `@vitejs/plugin-react`)
- **React Router DOM 7** (`react-router-dom`)
- **Socket.IO Client 4** (`socket.io-client`)
- **ESLint 10** (`eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`)

---

## Features

- **Kanban Board (`/dashboard`)**: Native drag-and-drop across `TODO`, `IN PROGRESS`, `REVIEW`, and `DONE`, live search, activity feed, and due-date notifications.
- **Dependency Locking & Visual Graph (`/dashboard?tab=dependencies`, `/graph`)**: Displays prerequisite chains, lock/unlock status, and the critical path.
- **Next Best Task (`PriorityCard`)**: Scores unlocked tasks by downstream impact, assignee, priority, and due date.
- **Delay Impact Predictor (`TaskDetailsModal`)**: Simulates how delaying a task affects downstream tasks.
- **Analytics (`/analytics`)**: Completion rate, status/priority distribution, overdue/due-soon counts, critical path summary, and member progress.
- **Team Collaboration (`/team`, `/accept-invite`)**: Board switcher, email & direct-link member invitations (`InviteModal`), pending invites, and assignee workload breakdown.
- **Authentication (`/login`, `/signup`)**: Email/password auth and Google Sign-In via Google Identity Services, backed by `AuthContext`.
- **Real-Time Updates**: Subscribes to live board updates over `Socket.IO` (`board:join`, `board:update`).

---

## Folder Structure

```text
FE/
├── index.html                         # Entry HTML (fonts + Google Identity Services script)
├── package.json                       # Dependencies & Vite/ESLint scripts
├── vite.config.js                     # Vite configuration
├── eslint.config.js                   # ESLint configuration
└── src/
    ├── main.jsx                       # App entry point
    ├── App.jsx                        # Client-side route definitions
    ├── components/
    │   ├── AppShell.jsx               # Navbar, collapsible sidebar, notification dropdown
    │   ├── DependencyGraphView.jsx    # Embedded SVG dependency graph
    │   ├── InviteModal.jsx            # Member invitation modal & copyable invite link
    │   ├── KanbanBoard.jsx            # Drag-and-drop Kanban columns and task cards
    │   ├── Logo.jsx                   # Weave SVG logo component
    │   ├── PriorityCard.jsx           # Recommended next task card
    │   ├── TaskDetailsModal.jsx       # Task info, blocker warning, delay simulator
    │   ├── TaskModal.jsx              # Create/edit task form with dependency picker
    │   └── ToastContainer.jsx         # Toast notification stack
    ├── context/
    │   ├── AuthContext.jsx            # Auth state, login, signup, googleLogin, logout
    │   ├── context.js                 # React AuthContext definition
    │   └── useAuth.js                 # useAuth hook
    ├── hooks/
    │   └── useToasts.js               # Toast state & auto-dismiss hook
    ├── pages/
    │   ├── LandingPage.jsx            # Landing page & interactive unlock demo
    │   ├── LoginPage.jsx              # Sign-in page
    │   ├── SignupPage.jsx             # Sign-up page
    │   ├── DashboardPage.jsx          # Main board, dependencies tab, activity tab
    │   ├── AnalyticsPage.jsx          # Board & member analytics
    │   ├── TeamPage.jsx               # Collaborators, invites, board switcher
    │   ├── GraphPage.jsx              # Full-page critical path & dependency graph
    │   ├── ProfilePage.jsx            # User profile & activity summary
    │   └── AcceptInvitePage.jsx       # Board invite preview & acceptance flow
    ├── services/
    │   └── api.js                     # Weave REST API client, task/activity mappers, Socket.IO
    ├── styles/                        # Modular CSS files per area/page
    └── utils/
        ├── dependencyGraph.js         # Cycle check, lock status, unmet deps, downstream count
        ├── dueDateNotifier.js         # Overdue / due-tomorrow helpers & browser notifications
        ├── impactPredictor.js         # Delay ripple simulation
        ├── priorityEngine.js          # Next-best-task scoring logic
        ├── storage.js                 # Session/activity browser storage helpers
        └── taskManager.js             # Task form validation & dependent lookup
```

---

## Routes

| Path | Component | Purpose |
| :--- | :--- | :--- |
| `/` or `/landing` | `LandingPage` | Overview & interactive dependency demo |
| `/login` | `LoginPage` | Email/password & Google sign-in |
| `/signup` | `SignupPage` | Account registration & Google sign-up |
| `/dashboard` | `DashboardPage` | Kanban board (`?tab=dependencies`, `?tab=activity`) |
| `/analytics` | `AnalyticsPage` | Task metrics, workload, and critical path |
| `/team` | `TeamPage` | Board switcher, collaborators, and invites |
| `/graph` | `GraphPage` | Standalone dependency & critical path SVG view |
| `/profile` | `ProfilePage` | Account info & recent workspace activity |
| `/accept-invite` | `AcceptInvitePage` | Accept board invitation from token URL |

---

## Local Development

### 1. Install dependencies

```bash
cd FE
npm install
```

### 2. Configure API Origin (Optional)

By default, `src/services/api.js` connects to `http://localhost:5000` when running on `localhost` or `127.0.0.1` (and falls back to the deployed API URL otherwise).

To override the backend URL, create `FE/.env`:

```env
VITE_API_URL=http://localhost:5000
```

Make sure the backend server (`../CE2/Backend`) is running on that port with `CLIENT_ORIGINS` allowing `http://localhost:5173`.

### 3. Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite development server (`http://localhost:5173`) |
| `npm run build` | Build production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint across the frontend codebase |
