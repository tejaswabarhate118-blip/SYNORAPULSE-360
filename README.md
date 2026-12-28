# SYNORAPULSE 360 – AI-Powered Smart Campus Platform

> **Study Smarter. Stay Connected. Feel Safer.**

A full-stack, responsive campus portal uniting academic study support, official college notices, event registrations, Lost & Found reporting with possible-match suggestions, and a clearly labelled SOS Demo/Test workflow—paired with a real **Python FastAPI** PDF analysis backend using **PyMuPDF** and **TF-IDF cosine similarity**.

---

## Architecture Overview

```text
Student / Admin Browser (React + Vite + Tailwind CSS)
   ├── Firebase Authentication (Student / Admin RBAC)
   ├── Cloud Firestore (notices, events, registrations, lostFoundReports, sosRequests, analysisHistory)
   ├── Firebase Storage (Lost & Found photos, notice attachments, event posters)
   └── Python FastAPI Backend (/health, /api/analyze-pdf)
         ├── PyMuPDF (fitz) — readable PDF text extraction
         └── scikit-learn TF-IDF + cosine similarity — topic frequency & question grouping
```

### Honest Demo / Simulation Fallback
- **Firebase not configured yet?** When `VITE_FIREBASE_*` environment variables are empty, the app displays a persistent **Demo/Simulation Mode** banner and persists changes locally in `localStorage` so evaluators can test every flow without fake claims of live cloud storage.
- **FastAPI backend offline?** The **AI Syllabus & PYQ Analyzer** pings `GET /health`. If offline, it refuses to fake live analysis of an uploaded PDF and instead offers a separate, clearly labelled **View Demo Sample Results** button.

---

## Firestore Collections

| Collection | Document ID | Purpose | Access Rule Summary |
| :--- | :--- | :--- | :--- |
| `users` | `{uid}` | Profile + `role` (`student` or `admin`) | Owner reads/updates own non-role fields; admin manages roles |
| `notices` | Auto ID | Digital Notice Board items | Public read; admin create/update/delete |
| `events` | Auto ID | Campus events & capacity | Public read; admin create/update/delete |
| `registrations` | `{eventId}_{userId}` | Event registrations (prevents duplicates) | Owner/admin read; signed-in owner creates |
| `lostFoundReports` | Auto ID | Lost/found reports (no public phone numbers) | Signed-in read; owner/admin update/delete |
| `sosRequests` | Auto ID | Simulated SOS demo requests (`isDemo: true`) | Owner reads own & creates; admin reads all & updates status |
| `analysisHistory` | Auto ID | Per-user metadata log of live PDF analyses | Strictly owner or admin |

Security rules are included in [`firestore.rules`](firestore.rules) and [`storage.rules`](storage.rules).

---

## Project Structure

```text
synorapulse-360/
├── backend/
│   ├── main.py                       # FastAPI server (/health, /api/analyze-pdf)
│   ├── analyzer.py                   # PyMuPDF extraction + TF-IDF topic/question grouping
│   ├── requirements.txt
│   ├── .env.example
│   ├── sample_papers/
│   │   └── generate_sample_pdf.py    # Generates DSA_PYQ_2023_2025.pdf for testing
│   └── tests/
│       └── test_analyzer.py          # Pytest verification suite
├── src/
│   ├── firebase/config.js            # Conditional Firebase initialization
│   ├── context/                      # AuthContext (RBAC), ToastContext
│   ├── services/                     # campusStore.js (Firestore + Demo), analyzerApi.js
│   ├── utils/                        # validation, formatting, Lost & Found matching
│   ├── data/seedData.js              # Realistic sample campus data (clearly marked)
│   ├── components/                   # AppShell, ProtectedRoute, StatusBadge, ConfirmDialog, etc.
│   └── pages/                        # 17 student, admin, and public routes
├── firestore.rules
├── storage.rules
├── vercel.json
└── .env.example
```

---

## Local Setup Instructions

### 1. Frontend Setup

```bash
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`.

#### Demo Mode Accounts (when `.env` has no Firebase keys)
- **Student:** `student@campus.edu` (any password, 6+ characters)
- **Admin:** `admin@campus.edu` (any password, 6+ characters)

> These work strictly in browser Demo/Simulation mode. Once Firebase credentials are added to `.env`, real Firebase Authentication is used automatically.

---

### 2. Firebase Configuration

1. Create a project in the [Firebase Console](https://console.firebase.google.com/).
2. Enable **Authentication → Email/Password**.
3. Create a **Cloud Firestore** database.
4. Enable **Firebase Storage**.
5. Copy your Web App config values into `.env` (matching `.env.example`).
6. Deploy the included security rules:
   ```bash
   firebase deploy --only firestore:rules,storage
   ```
7. **Creating an Admin user:**
   - Sign up via the app (self-registered users default securely to `role: "student"`).
   - In the Firebase Console → **Firestore Database → `users/{uid}`**, change `role` from `"student"` to `"admin"`.

---

### 3. FastAPI PDF Analyzer Backend Setup

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate        # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
```

Generate a sample test PDF and start the API server:

```bash
python sample_papers/generate_sample_pdf.py
uvicorn main:app --reload --port 8000
```

Verify the health endpoint: `http://localhost:8000/health`  
Interactive API docs: `http://localhost:8000/docs`

Run backend unit tests:

```bash
pytest -v
```

---

## Deploying to Vercel (Frontend)

1. Push the repository to GitHub (`.env` is gitignored).
2. Import the repository in [Vercel](https://vercel.com/).
3. Framework preset: **Vite** (Build command: `npm run build`, Output directory: `dist`).
4. Add the `VITE_FIREBASE_*` and `VITE_ANALYZER_API_URL` environment variables in Vercel Project Settings.
5. `vercel.json` is already configured with SPA rewrites so direct route refreshes (`/admin/notices`, `/events/123`, etc.) work seamlessly.
6. Deploy the `backend/` FastAPI service separately on Render, Railway, or Fly.io, and set `ALLOWED_ORIGINS` to your Vercel domain.

---

## Important Disclaimers

- **PYQ Analyzer:** Results are derived from historical question papers as study-support insights. They **do not** predict or guarantee future examination questions. Scanned image-only PDFs require OCR before upload (not implemented in this prototype).
- **SOS Emergency Workflow:** Strictly a **Demo / Test Mode** hackathon workflow. It does **not** dispatch real emergency alerts, SMS messages, or security teams.
