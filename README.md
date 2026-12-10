# Weave — Real-Time Kanban with Dependency-Based Task Locking

Weave is a full-stack collaborative Kanban application where tasks enforce prerequisite order. A task stays **locked** until everything it depends on is marked **Done**, and completing a prerequisite automatically unlocks downstream tasks in real time across connected team members.

🌐 **Live Demo:** https://weave-murex-three.vercel.app/

---

## Table of Contents

- [Core Concept](#core-concept)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [Repository Structure](#repository-structure)
- [How the Dependency Engine Works](#how-the-dependency-engine-works)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [1. Backend Setup (`CE2/Backend`)](#1-backend-setup-ce2backend)
  - [2. Frontend Setup (`FE`)](#2-frontend-setup-fe)
- [Application Routes (`FE`)](#application-routes-fe)
- [API Overview (`CE2/Backend`)](#api-overview-ce2backend)
- [Running Tests & Checks](#running-tests--checks)
- [API Collection](#api-collection)

---

## Core Concept

Most Kanban boards let any card be dragged into any column at any time—even when prerequisite work is incomplete. Weave enforces execution order on the server:

- **Dependency Locking:** A task with unfinished prerequisites cannot move out of `TODO`.
- **Automatic Unlock Propagation:** Marking a dependency `DONE` automatically unlocks every waiting task (and cascades through multi-step chains like `A → B → C`).
- **Cycle Prevention:** Circular dependencies (e.g., `A → B → A`) are detected and rejected before saving.
- **Re-locking on Reopen:** Moving a completed prerequisite back to an earlier stage resets and re-locks affected downstream tasks.

---

## Key Features

- **React 19 + Vite Frontend (`FE`)**:
  - **Kanban Dashboard (`/dashboard`)**: Native HTML5 drag-and-drop across `TODO`, `IN PROGRESS`, `REVIEW`, and `DONE`, search filtering, live activity feed, and due-date reminders.
  - **Smart Priority Card**: Scores unlocked tasks by downstream impact, assignee ownership, priority (`HIGH` / `MEDIUM` / `LOW`), and due-date urgency to recommend the next best task.
  - **Delay Impact Simulator**: Inside task details, simulates how delaying a task by *N* days ripples across dependent tasks.
  - **Dependency & Critical Path Views (`/dashboard?tab=dependencies`, `/graph`)**: Interactive SVG dependency graph highlighting the critical path and node status.
  - **Analytics (`/analytics`)**: Completion rate, status/priority distribution, overdue and due-soon counts, critical path summary, and per-member breakdown.
  - **Team Collaboration (`/team`, `/accept-invite`)**: Invite collaborators via email or direct link, revoke pending invites, switch between owned and shared boards, and track per-assignee task progress.
  - **Profile (`/profile`)**: User account details, workspace task metrics, and recent board activity.
- **Authentication**:
  - Email/password signup and login with `bcryptjs` password hashing and 7-day JWT sessions.
  - **Continue with Google** via Google Identity Services token verification.
- **Real-Time Sync (`Socket.IO`)**:
  - Authenticated board rooms (`board:<id>`) broadcast task creations, moves, dependency changes, edits, deletions, and membership updates instantly.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend (`FE`)** | React 19, Vite 8, React Router DOM 7, Socket.IO Client 4, CSS |
| **Backend (`CE2/Backend`)** | Node.js, Express 4, MongoDB & Mongoose 8, Socket.IO 4 |
| **Auth & Mail** | JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, Google OAuth token verification, `nodemailer` |
| **Testing & Tooling** | Node engine test suite (`engine.test.js`), ESLint 10, Postman / Thunder Client collection |

---

## Repository Structure

```text
weavefinalreact/
├── FE/                                # Active React + Vite Frontend
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx                    # Route definitions
│       ├── main.jsx
│       ├── components/                # AppShell, KanbanBoard, PriorityCard, modals, graph view
│       ├── context/                   # AuthContext & useAuth hook
│       ├── hooks/                     # useToasts
│       ├── pages/                     # Landing, Login, Signup, Dashboard, Analytics, Team, Graph, Profile, AcceptInvite
│       ├── services/
│       │   └── api.js                 # REST API client, task/activity mappers, Socket.IO subscriber
│       ├── styles/                    # Page & component stylesheets
│       └── utils/                     # dependencyGraph, priorityEngine, impactPredictor, dueDateNotifier, taskManager, storage
│
├── CE2/                               # Fullstack MVC Edition (Backend used by FE)
│   ├── Backend/                       # Active Node.js + Express + MongoDB + Socket.IO Server
│   │   ├── server.js                  # Express app, CORS, routes, Socket.IO auth & rooms
│   │   ├── seed.js                    # Database seed script
│   │   ├── package.json
│   │   ├── controllers/               # authController, boardController, taskController, inviteController
│   │   ├── middleware/                # JWT auth middleware
│   │   ├── models/                    # Mongoose models: User, Board, Task, Invite
│   │   ├── routes/                    # /api/auth, /api/boards, /api/tasks, /api/invites
│   │   ├── utils/                     # engine.js (graph/locks/critical path), mailer.js, helpers.js
│   │   └── test/
│   │       └── engine.test.js         # 14 dependency-engine unit tests
│   ├── Frontend/                      # Earlier vanilla HTML/CSS/JS frontend
│   └── Weave_API_Collection.json      # Postman / Thunder Client API collection
│
└── CE1/                               # Initial static HTML/CSS/JS prototype
```

---

## How the Dependency Engine Works

- **Cycle Detection (`CE2/Backend/utils/engine.js`, `FE/src/utils/dependencyGraph.js`)**: Walks outward from each proposed dependency using graph traversal. If the target task is reachable, saving the dependency is rejected with `400 Bad Request` to prevent loops.
- **Lock & Unlock Propagation (`CE2/Backend/utils/engine.js`)**: A task is locked whenever any task in its `dependsOn` list is not `done`. Completing a prerequisite unlocks dependents; reopening a completed prerequisite traverses downstream dependents via BFS and resets started tasks back to `todo`.
- **Critical Path (`GET /api/boards/:id/critical-path`)**: Computes the longest remaining dependency chain weighted by task effort (`estimate`) to highlight bottlenecks.
- **Priority Scoring (`FE/src/utils/priorityEngine.js`)**: Ranks unlocked, incomplete tasks using downstream unblock count, assignee match, overdue/due-tomorrow status, and priority level.

---

## Getting Started

### Prerequisites

- **Node.js** (v18+ recommended) and **npm**
- A **MongoDB** database connection string (MongoDB Atlas or local MongoDB)

### 1. Backend Setup (`CE2/Backend`)

```bash
cd CE2/Backend
npm install
```

Create a `.env` file inside `CE2/Backend/` with the following variables:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_long_random_jwt_secret

# Allowed frontend origins (comma-separated)
CLIENT_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
CLIENT_URL=http://localhost:5173

# Optional: SMTP settings for board invitation emails
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
MAIL_FROM=Weave <your_email@gmail.com>

# Optional: Google Sign-In
GOOGLE_CLIENT_ID=your_google_oauth_client_id
```

Start the backend server:

```bash
npm run dev     # or: npm start
```

The API and Socket.IO server will start on `http://localhost:5000`.

### 2. Frontend Setup (`FE`)

In a new terminal:

```bash
cd FE
npm install
npm run dev
```

Vite will serve the React app at `http://localhost:5173`.

> **Optional:** To point the frontend at a non-local backend URL, set `VITE_API_URL` in `FE/.env` (defaults to `http://localhost:5000` on localhost).

---

## Application Routes (`FE`)

| Route | Description |
| :--- | :--- |
| `/` or `/landing` | Product landing page with live interactive lock/unlock demo |
| `/login` | Sign in with email/password or Google |
| `/signup` | Create a new account or sign up with Google |
| `/dashboard` | Kanban board (`?tab=dependencies` and `?tab=activity` supported) |
| `/analytics` | Board metrics, completion rates, workload, and critical path |
| `/team` | Board switcher, collaborators, pending invites, and assignee breakdown |
| `/graph` | Full-page interactive dependency & critical path SVG graph |
| `/profile` | Account overview and recent activity |
| `/accept-invite` | Preview and accept board invitations via token link |

---

## API Overview (`CE2/Backend`)

| Area | Endpoints |
| :--- | :--- |
| **Health** | `GET /api/health` |
| **Auth** | `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/google`, `GET /api/auth/me` |
| **Boards** | `GET /api/boards`, `POST /api/boards`, `GET /api/boards/:id`, `DELETE /api/boards/:id`, `GET /api/boards/:id/critical-path` |
| **Tasks** | `POST /api/boards/:id/tasks`, `PUT /api/tasks/:id`, `PUT /api/tasks/:id/status`, `PUT /api/tasks/:id/dependencies`, `DELETE /api/tasks/:id` |
| **Collaboration & Invites** | `POST /api/boards/:id/invites`, `DELETE /api/boards/:id/invites/:inviteId`, `DELETE /api/boards/:id/members/:userId`, `GET /api/invites/preview`, `POST /api/invites/accept`, `GET /api/invites/my-pending`, `POST /api/invites/:inviteId/accept-direct` |

---

## Running Tests & Checks

```bash
# Backend dependency engine tests (14 test cases)
cd CE2/Backend
npm test

# Frontend lint & production build
cd FE
npm run lint
npm run build
```

---

## API Collection

A pre-configured Postman / Thunder Client collection is available at [CE2/Weave_API_Collection.json](CE2/Weave_API_Collection.json) covering authentication, boards, critical path, dependency-enforced task moves, and team invitations.
