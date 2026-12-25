# True Guidance — GLS University Academic Platform

An academic collaboration platform for **GLS University** connecting **Students**, **Faculty**, and **Alumni**, with a dedicated **Super Administrator** control suite.

Built with the **MERN Stack**:
- **Frontend**: React 18, Vite, Tailwind CSS, Lucide Icons, Socket.io Client, Axios, React Router DOM v6
- **Backend**: Node.js, Express, MongoDB (Mongoose), Socket.io, JSON Web Tokens (JWT), BcryptJS, Multer
- **Database**: Standard MongoDB support with automatic **Zero-Config Embedded MongoDB** fallback (`mongodb-memory-server`) for instant execution out-of-the-box.

---

## Roles & Access Matrix

| Role | Self-Registration | Admin Approval Needed? | Core Platform Permissions |
| :--- | :--- | :--- | :--- |
| **Student** | Yes | **No** — Active immediately | Dashboard, Chat, View/Download Resources, Create & Join Projects, Request Mentorship, Connections Network, Feedback |
| **Faculty** | Yes | **Yes** — Starts as `pending` | Same as student plus Resource Uploads, Manage Capstone Projects, Accept/Decline Mentorship Requests |
| **Alumni** | Yes | **Yes** — Starts as `pending` | Same as Faculty (Resource Uploads, Mentorship Guidance, Professional Connections) |
| **Admin** | **No** — Seeded only | N/A | Dedicated Admin Portal (`/admin`): Telemetry, User Directory, Faculty/Alumni Approvals, CSV & PDF-Ready Reports, Feedback Triage, Admin Settings |

---

## Master Admin Account

As required by the specification, the application seeds only the single master Administrator account on startup (admin accounts cannot self-register):

| Role | Email | Password | Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | `<your ADMIN_EMAIL>` | `<your ADMIN_PASSWORD>` | Active | Master Administrator (can be changed from Admin Settings) |

All other university roles (**Student**, **Faculty**, **Alumni**) start completely fresh and can self-register via the [`/register`](http://localhost:5173/register) page. Faculty and Alumni will route to the Admin Approvals queue for sign-off before their logins activate.

---

## Pages & Features

1. **Landing Page (`/`)**:
   - Header with True Guidance logo (clicking reloads/returns to `/`).
   - Hero banner with CTA buttons (`Get Started` $\rightarrow$ `/register`, `Log In` $\rightarrow$ `/login`).
   - Four-card feature grid (Real-time Chat, Academic Resources, Collaborative Projects, 1:1 Mentorship).
   - If visitor is already authenticated, automatically redirects to `/dashboard` (or `/admin`).

2. **Register (`/register`)**:
   - Full Name, University Email, Department, Password ($\ge 6$ characters), and a 4-role switcher (Student, Faculty, Alumni, Admin).
   - Clicking **Admin** immediately redirects to `/login` with no account created.
   - Submitting as **Student**: account created as `status: active` $\rightarrow$ redirects to `/login` with success banner.
   - Submitting as **Faculty/Alumni**: account created as `status: pending` $\rightarrow$ creates Admin notification $\rightarrow$ redirects to `/login` with *"Registration submitted — pending admin approval."*

3. **Login (`/login`)**:
   - Form for Email and Password.
   - Handles exact modal alerts:
     - No account with email $\rightarrow$ *"No account found. Please register first."* (with link to `/register`).
     - Status `pending` $\rightarrow$ *"Your account is pending admin approval."*
     - Status `rejected` $\rightarrow$ *"Your registration was not approved. Contact the administrator."*
     - Password mismatch $\rightarrow$ *"Incorrect email or password."*
     - Success $\rightarrow$ Issues JWT and redirects to `/dashboard` (or `/admin` if Admin).

4. **Dashboard (`/dashboard`)**:
   - Persistent sidebar + top bar with Notification bell (with unread badge) and Profile avatar.
   - 4 Interactive Stat Cards (Active Chats, Resources Shared, Active Projects, Connections) — each clickable to route directly to that page.
   - Live Recent Activity Feed showing user interactions.

5. **Real-Time Chat (`/chat`)**:
   - Left panel: Search filter, conversation list with avatar, last message preview, timestamp, unread badge, and live green online/offline status dot.
   - Right panel: Socket.io real-time chat with message bubbles, timestamps, typing indicators, and send button.
   - Permissions: Users can only message contacts who are confirmed connections or in an accepted mentorship.

6. **Academic Resources (`/resources`)**:
   - Search bar (matches title, subject, category) + category filter chips + resource type filter (Notes, Video, Document, Research Paper, Other).
   - Upload Resource button: Visible & enabled strictly for **Faculty & Alumni**; hidden/disabled for Students.
   - Auto file metadata: size, mime type, and upload date are captured automatically from uploaded files.
   - Resource cards with type icon, uploader, size, download count, View and Download buttons.

7. **Collaborative Projects (`/projects`)**:
   - Tabs: All Projects, My Projects, In Progress, Completed.
   - Create Project: Available to all roles (title, description, tags, requirements to join, max members, due date).
   - Join Project: Available strictly to **Students**.
   - Project cards: Progress bar (%), status badge, member avatars, and detail view.
   - Project Owner controls: Slider to update progress % and status directly.

8. **Mentorship (`/mentorship`)**:
   - Search by name, subject, or expertise + role filter (Faculty/Alumni) + availability filter (Available/Busy).
   - Mentor cards with star rating, years of experience, campus location, and "Request Mentorship" modal.
   - "My Mentors" view showing current user's mentors/mentees.
   - Faculty/Alumni "Mentorship Requests" screen with Pending and History tabs, featuring Accept and Decline actions.

9. **Connections (`/connections`)**:
   - 4 Tabs: Find People, My Connections, Requests (incoming), Sent (outgoing).
   - Searchable directory of all GLS university members with Connect / Disconnect buttons.
   - Accepting requests enables messaging in Chat.

10. **Feedback (`/feedback`)**:
    - Left column: Category chips (Course, Faculty, Infrastructure, Administration, Other), subject, 1-5 star selector, text box, submit button.
    - Right column: "Your Contribution" (total feedback, reviewed count, in-progress count) and recent submission history with status badges.

11. **Admin Portal (`/admin`)**:
    - Dedicated sidebar: Overview, Users, Approvals, Reports, Feedback, Settings.
    - **Overview**: 8 metric cards, monthly growth activity chart, role distribution ratio, and pending approvals preview.
    - **Users**: Full user management with role and status filters.
    - **Approvals**: Dedicated queue for pending Faculty and Alumni with Accept (`active`) and Reject (`rejected`) buttons.
    - **Reports**: One-click real-data CSV exports (Users, Projects, Resources, Platform Summary) + a formatted Printable PDF report.
    - **Feedback**: Review and mark feedback as reviewed.
    - **Settings**: Update admin master login email and password (re-hashed with bcrypt).

---

## Directory Structure

```
True Guidance/
├── backend/ (or server/)
│   ├── config/db.js              # MongoDB connection & Memory Server fallback
│   ├── middleware/               # auth.js, roleCheck.js, upload.js
│   ├── models/                   # User, Connection, MentorshipRequest, Message, Resource, Project, Feedback, Notification
│   ├── routes/                   # auth, users, connections, mentorship, chat, resources, projects, feedback, notifications, admin
│   ├── sockets/chatSocket.js     # Socket.io online/offline tracking & real-time messaging
│   ├── seed/seedData.js          # Default admin & sample dataset populator
│   ├── uploads/                  # Multer local storage directory
│   ├── test_api.js               # Automated integration test suite
│   ├── package.json              # Express, Mongoose, Socket.io, Multer, bcryptjs, JWT
│   └── server.js                 # Server entrypoint (Port 5000)
│
├── frontend/ (or client/)
│   ├── src/
│   │   ├── components/           # AppLayout, AdminLayout, Navbar, Modal, Toast, ProtectedRoute
│   │   ├── context/              # AuthContext, SocketContext
│   │   ├── pages/                # LandingPage, LoginPage, RegisterPage, DashboardPage, ChatPage, ResourcesPage, ProjectsPage, MentorshipPage, ConnectionsPage, FeedbackPage, ProfilePage
│   │   ├── pages/admin/          # AdminOverview, AdminUsers, AdminApprovals, AdminReports, AdminFeedback, AdminSettings
│   │   ├── services/api.js       # Axios HTTP client with JWT interceptor
│   │   ├── App.jsx               # Routes configuration
│   │   └── main.jsx              # React DOM render
│   ├── tailwind.config.js        # Theme styling with GLS Navy branding (#1e3a5f)
│   ├── vite.config.js            # Vite configuration with proxy to backend
│   └── package.json              # React 18, Vite, Tailwind, Lucide Icons, Socket.io
│
├── package.json                  # Root orchestration scripts
└── README.md
```

---

## Quick Start & Installation

### 1. Prerequisites
- **Node.js**: Version 18 or 20+ (already installed in your environment under `AppData\Local\Programs\nodejs`)
- **MongoDB**: Optional! If a local MongoDB instance on port 27017 is not detected, the backend will **automatically spin up an embedded in-memory MongoDB instance** so you can run the app immediately.

### 2. Running the Application

#### Option A: Start Both Backend and Frontend
Open two terminal windows:

**Terminal 1 — Backend Server:**
```powershell
cd backend
npm start
```
*The server will boot on `http://localhost:5000`, connect to MongoDB, seed initial data, and initialize Socket.io.*

**Terminal 2 — Frontend App:**
```powershell
cd frontend
npm run dev
```
*The frontend will launch at `http://localhost:5173`.*

Open your browser and navigate to:
👉 **`http://localhost:5173`**

---

## Running Automated Backend Tests

To run the automated end-to-end verification script against all API routes, permissions, and roles:
```powershell
cd backend
npm test
```
All 13 validation suites will run and output pass/fail results.

## Interactive demo mode
The login page offers Student, Faculty, Alumni and Admin demos. Each visitor gets a temporary MongoDB database (`tgd_<session>`) with fictional data; all existing routes run against it. Uploads are disabled, and sessions expire after `DEMO_SESSION_TTL_MINUTES`.

**Run:** `cd backend && npm ci && cp .env.example .env` (fill values), `npm start`; `cd frontend && npm ci && npm run dev`.
**Preview seed:** `npm run seed:demo` · **Tests:** `npm test` (needs MongoDB; set `MONGOMS_SYSTEM_BINARY` if not at the default path).

**Deploy**
1. Atlas: create a separate cluster/user for `DEMO_MONGODB_URI`, allowed to create and drop databases. The free tier limits collections, so keep `DEMO_MAX_SESSIONS` at about 20.
2. Render: root `backend`, build `npm ci`, start `node server.js`, set the variables from `.env.example` (`CLIENT_URL` = your Vercel URL).
3. Vercel: root `frontend`, set `VITE_API_URL=https://<render-app>/api` and `VITE_SOCKET_URL=https://<render-app>`.

**Security:** rotate the Cloudinary API secret, JWT secret and admin password that were previously in the repository.
