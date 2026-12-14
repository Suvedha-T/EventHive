# EventHive — College-Wide Event Discovery & Management Platform

**Tagline:** *Discover. Register. Participate.*

EventHive is a full-stack MERN (MongoDB, Express.js, React, Node.js) campus event discovery, approval, and registration platform featuring role-based access control (**Admin**, **Department Organizer**, **Student**), atomic capacity-safe event registrations, in-app notifications, analytics dashboards, and a **Google Gemini AI Event Discovery Assistant** strictly grounded in live MongoDB records.

---

## Architecture & Project Structure

```text
EventHive/
├── client/                     # React + Vite + Tailwind CSS frontend
│   ├── src/
│   │   ├── components/         # Reusable UI components (EventCard, ConfirmModal, etc.)
│   │   ├── context/            # AuthContext (JWT session + role state)
│   │   ├── layouts/            # PublicLayout & DashboardLayout (role sidebars)
│   │   ├── pages/              # Common, Student, Organizer, and Admin pages
│   │   ├── services/           # Axios client with Bearer token & 401 interceptors
│   │   ├── utils/              # Constants, date/fee formatters
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── vercel.json
│   └── package.json
├── server/                     # Node.js + Express + Mongoose REST API
│   ├── api/index.js            # Vercel serverless entry point
│   ├── config/db.js            # Cached MongoDB connection helper
│   ├── controllers/            # Route handlers (auth, events, registrations, ai, dashboards, etc.)
│   ├── middleware/             # JWT protect, authorize(roles), rateLimit, validation, error handler
│   ├── models/                 # Mongoose schemas (User, Department, Event, Registration, ExternalEvent, Notification)
│   ├── routes/                 # Modular Express routers
│   ├── services/geminiService.js # Google Gemini (@google/genai) filter extraction + grounded recommendations
│   ├── tests/                  # Automated integration & workflow tests (Node test runner + Supertest)
│   ├── utils/seed.js           # Safe seed script for initial admin, departments, and optional demo data
│   ├── app.js
│   ├── server.js
│   ├── vercel.json
│   ├── .env.example
│   └── package.json
├── postman/
│   ├── EventHive_API_Collection.json
│   └── EventHive_Local_Environment.json
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Node.js** >= 18 (verified on v26)
- **npm** >= 9
- **MongoDB Atlas** cluster (or local MongoDB instance)
- **Google Gemini API Key** (from Google AI Studio) for the AI Event Finder

---

## Local Development Setup

### 1. Backend Setup (`server/`)

```bash
cd server
npm install
cp .env.example .env
```

Edit `server/.env` and configure:
- `MONGO_URI` — Your MongoDB Atlas connection string
- `JWT_SECRET` — A strong random secret (32+ characters)
- `GEMINI_API_KEY` — Your Google Gemini API key (kept strictly on the backend)
- `CLIENT_URL` — `http://localhost:5173`
- `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` — Initial administrator credentials

Seed initial departments, admin account, and optional demo data:

```bash
npm run seed
```

Start the backend server:

```bash
npm run dev
```

The API will run on `http://localhost:5000` (`GET /api/health` checks status and DB connectivity).

### 2. Frontend Setup (`client/`)

```bash
cd client
npm install
cp .env.example .env
```

Ensure `client/.env` contains:

```env
VITE_API_URL=http://localhost:5000/api
```

Start the Vite development server:

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Seeded Demo Credentials (Development Only)

When `SEED_INCLUDE_DEMO_DATA=true` in `server/.env`, `npm run seed` creates:
- **Admin:** `SEED_ADMIN_EMAIL` (default `admin@eventhive.edu`) / `SEED_ADMIN_PASSWORD`
- **Organizers:** `cse.organizer@eventhive.edu`, `aiml.organizer@eventhive.edu`, `ece.organizer@eventhive.edu` / `EventHive@123`
- **Students:** `rohan.cse@eventhive.edu`, `ananya.aiml@eventhive.edu` / `EventHive@123`

> **Production Note:** Set `SEED_INCLUDE_DEMO_DATA=false` and use a strong `SEED_ADMIN_PASSWORD` before running `npm run seed` against a production database.

---

## Automated Backend Tests

Run the full integration test suite (uses `mongodb-memory-server` and `supertest`, testing auth, RBAC, department integrity, event approvals, concurrency-safe registration capacity, duplicate prevention, notifications, dashboards, and AI grounding/error handling):

```bash
cd server
npm test
```

---

## Postman API Testing

1. Open Postman and import:
   - `postman/EventHive_API_Collection.json`
   - `postman/EventHive_Local_Environment.json`
2. Select **EventHive Local Environment**.
3. Run folder **1. Authentication** → **Admin Login** (or **Organizer Login** / **Student Login**) to automatically populate `token`, `adminToken`, `organizerToken`, and `studentToken` environment variables.
4. Run folders in order (1 through 8) or use Postman Collection Runner.

---

## Deployment Guide

### 1. MongoDB Atlas
1. Create a free M0 cluster in [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user and configure Network Access (`0.0.0.0/0` for Vercel serverless functions).
3. Copy the connection string into `MONGO_URI` and run `npm run seed` once from local with `SEED_INCLUDE_DEMO_DATA=false` (or `true` for demo).

### 2. GitHub Preparation
1. Initialize Git in the root `EventHive/` folder (`.gitignore` excludes `node_modules`, `.env`, and `dist/`):
   ```bash
   git init
   git add .
   git commit -m "Initial commit: EventHive full-stack MERN platform"
   ```
2. Push to your GitHub repository:
   ```bash
   git remote add origin https://github.com/<your-username>/eventhive.git
   git branch -M main
   git push -u origin main
   ```

### 3. Deploy Backend on Vercel (Serverless)
1. Import your GitHub repository in Vercel and set **Root Directory** to `server`.
2. `server/vercel.json` routes all requests to `server/api/index.js` (`@vercel/node`).
3. Add Environment Variables in Vercel Project Settings:
   - `MONGO_URI`
   - `JWT_SECRET`
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL=gemini-3.8-flash`
   - `CLIENT_URL=https://<your-frontend-domain>.vercel.app`
   - `NODE_ENV=production`
4. Deploy and verify `https://<your-backend-domain>.vercel.app/api/health`.

### 4. Deploy Frontend on Vercel
1. Create a second Vercel project importing the same repo with **Root Directory** set to `client`.
2. Framework Preset: **Vite** (`npm run build`, output directory `dist`). `client/vercel.json` handles SPA client-side routing rewrites.
3. Add Environment Variable:
   - `VITE_API_URL=https://<your-backend-domain>.vercel.app/api`
4. Deploy and update `CLIENT_URL` on the backend Vercel project to match the production frontend URL.
