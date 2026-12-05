# PulseWorks AI — Full-Stack Workspace Task Management Platform

PulseWorks AI is a full-stack MERN workspace and task management platform featuring role-based access control (Admin & Member), workspace isolation, task CRUD, image attachment management, live workspace activity feeds, Recharts analytics, and AI-powered task summarization & grounded document Q&A.

---

## Technology Stack

- **Frontend:** React 18, Vite, JavaScript, React Router DOM, Context API, Axios, Tailwind CSS, Lucide React, Recharts
- **Backend:** Node.js, Express.js, Mongoose ODM, JWT (HTTP-only cookies), bcryptjs, Multer, Zod, Helmet, CORS, pdf-parse, mammoth
- **Database:** MongoDB
- **AI Integration:** Gemini / OpenAI REST API via server-side `AI_API_KEY`, with an explicit local extractive fallback when no API key is configured.

---

## Project Structure

```text
pulseworks-ai/
├── client/                 # React + Vite frontend
│   ├── src/
│   │   ├── components/     # Common, modals, dashboard, tasks UI components
│   │   ├── context/        # AuthContext & ToastContext
│   │   ├── layouts/        # PublicLayout & AppLayout
│   │   ├── pages/          # Login, Signup, Tasks, TaskDetails, Analytics, Settings, Admin
│   │   ├── routes/         # ProtectedRoute (auth + admin guard)
│   │   ├── services/       # Axios API client & service wrappers
│   │   └── utils/          # DD-MM-YYYY date & file-size formatters
│   ├── package.json
│   └── vite.config.js
├── server/                 # Node.js + Express backend
│   ├── config/             # MongoDB connection setup
│   ├── controllers/        # Auth, Workspace, Task, Attachment, AI, Admin controllers
│   ├── middleware/         # Auth, Role, Multer Upload, Central Error middleware
│   ├── models/             # User, Workspace, Task, Activity Mongoose models
│   ├── routes/             # REST API v1 routes
│   ├── scripts/            # Admin seed script
│   ├── tests/              # End-to-end API integration tests
│   ├── uploads/            # Stored image attachments & queryable documents
│   ├── utils/              # Validators, AI service, document extractor, activity logger
│   ├── app.js
│   ├── index.js
│   ├── package.json
│   └── .env.example
└── README.md
```

---

## Prerequisites

- **Node.js** v18+ (tested on Node v26.13.1)
- **MongoDB** Community Server (local on `127.0.0.1:27017` or MongoDB Atlas URI)

---

## Environment Configuration

1. Copy `server/.env.example` to `server/.env`:
   ```bash
   cp server/.env.example server/.env
   ```
2. Update the values in `server/.env`:
   ```env
   PORT=5000
   MONGO_URI=mongodb://127.0.0.1:27017/pulseworks_ai
   JWT_SECRET=your_long_random_secret_key_here
   CLIENT_URL=http://localhost:5173
   NODE_ENV=development
   AI_API_KEY=
   AI_PROVIDER=gemini
   AI_MODEL=gemini-2.0-flash
   ADMIN_NAME=System Administrator
   ADMIN_EMAIL=admin@pulseworks.ai
   ADMIN_PASSWORD=Admin@PulseWorks2026
   ```
   - **MongoDB Setup:** Ensure MongoDB is running locally (`mongod`) or set `MONGO_URI` to your MongoDB Atlas connection string.
   - **AI Configuration:** Set `AI_API_KEY` (supports Gemini API keys or OpenAI `sk-...` keys). If `AI_API_KEY` is left blank, PulseWorks AI automatically switches to a clearly labeled local extractive fallback for summarization and document retrieval Q&A.

---

## Installation & Running Locally

### 1. Backend Setup
```bash
cd server
npm install
npm run dev
```
The API server starts on `http://localhost:5000` (base path `/api/v1`).

### 2. Frontend Setup
```bash
cd client
npm install
npm run dev
```
The Vite frontend starts on `http://localhost:5173` and proxies `/api` and `/uploads` requests to `http://localhost:5000`.

---

## Creating the First Administrator Account

Public signup (`/signup`) always creates a `member` account and never allows self-assignment of administrator privileges. To provision the first `admin` account:

1. Ensure `MONGO_URI`, `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` are configured in `server/.env`.
2. Run the seed script from `server/`:
   ```bash
   npm run seed:admin
   ```
3. Sign in at `http://localhost:5173/login` using the configured `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

---

## Testing Instructions

### Automated Backend Integration Tests
Make sure MongoDB is running locally on `127.0.0.1:27017` (or pass `TEST_MONGO_URI`), then run:
```bash
cd server
npm test
```
This runs `server/tests/api.test.js` covering:
- Signup, duplicate email rejection, password hashing, HTTP-only cookie JWT auth, logout, session persistence, profile & password updates
- Role-based access control (401 unauthenticated, 403 member on admin endpoints, 200 admin access)
- Task validation (`Title must be 3-120 characters`), CRUD, status filtering, global search, analytics calculation, workspace isolation
- Attachment upload validation (PNG/JPG/JPEG accepted, unsupported types & >5 MB rejected, deletion cleans disk & DB)
- AI summary fallback & grounded document Q&A (source citations + insufficient-information handling)

### Frontend Production Build Verification
```bash
cd client
npm run build
```

---

## Sample API Requests (Base URL: `http://localhost:5000/api/v1`)

### Signup
```bash
curl -i -X POST http://localhost:5000/api/v1/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"name":"Alex Morgan","email":"alex@example.com","password":"Password123","confirmPassword":"Password123"}'
```

### Login (saves HTTP-only cookie to `cookies.txt`)
```bash
curl -c cookies.txt -X POST http://localhost:5000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alex@example.com","password":"Password123"}'
```

### Create Task
```bash
curl -b cookies.txt -X POST http://localhost:5000/api/v1/tasks \
  -H "Content-Type: application/json" \
  -d '{"title":"Prepare Release Notes","description":"Draft changelog for v1.0","status":"To do","priority":"High","dueDate":"2026-12-20"}'
```

### Upload Image Attachment (PNG/JPG/JPEG, max 5 MB)
```bash
curl -b cookies.txt -X POST http://localhost:5000/api/v1/tasks/<TASK_ID>/attachments \
  -F "file=@./screenshot.png"
```

### Generate AI Summary
```bash
curl -b cookies.txt -X POST http://localhost:5000/api/v1/ai/tasks/<TASK_ID>/summarize
```

### Upload Queryable Document & Ask Question
```bash
curl -b cookies.txt -X POST http://localhost:5000/api/v1/ai/tasks/<TASK_ID>/documents \
  -F "file=@./spec.pdf"

curl -b cookies.txt -X POST http://localhost:5000/api/v1/ai/tasks/<TASK_ID>/ask \
  -H "Content-Type: application/json" \
  -d '{"question":"What is the deployment schedule?"}'
```

### Admin Overview (Admin Cookie Required)
```bash
curl -b admin_cookies.txt http://localhost:5000/api/v1/admin/users
```

