# Render Free Web Service Deployment Guide — SYNORAPULSE 360

Deploy the FastAPI backend (`backend/`) to Render's **Free** tier — no Google Cloud Run and no Firebase Blaze billing required.

---

## Step 1: Push Your Latest Code to GitHub
Make sure `backend/Dockerfile`, `backend/.dockerignore`, and `render.yaml` are committed and pushed. Never commit `backend/.env` or any `service-account.json`.

## Step 2: Connect the GitHub Repository on Render
1. Go to https://dashboard.render.com and sign in with GitHub.
2. Click **New +** → **Web Service**.
3. Select your `synorapulse-360` GitHub repository.

## Step 3: Configure the Web Service
- **Name:** `synorapulse-api`
- **Root Directory:** `backend`
- **Runtime / Environment:** `Docker` (uses `backend/Dockerfile`)
- **Instance Type / Plan:** `Free`
- **Port:** Render automatically injects `PORT` (defaults to `10000`).
- **Start Command:** Handled by `Dockerfile`:
  ```bash
  uvicorn main:app --host 0.0.0.0 --port $PORT
  ```

## Step 4: Add Environment Variables in Render
Under **Environment → Environment Variables**, add:

| Key | Value |
|---|---|
| `FIREBASE_PROJECT_ID` | `synorapulse-360` |
| `ALLOWED_ORIGINS` | `https://synorapulse-360.web.app,https://synorapulse-360.firebaseapp.com,http://localhost:5173` |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Full JSON content of your Firebase Admin service account key *(required outside Google Cloud)* |
| `CLOUDINARY_CLOUD_NAME` | Your Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Your Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Your Cloudinary API secret |

> **Where to get `FIREBASE_SERVICE_ACCOUNT_JSON`:** Firebase Console → Project Settings → Service Accounts → **Generate new private key**. Paste the downloaded JSON contents directly into Render's secret field (never commit the file).

## Step 5: Deploy the Service
Click **Create Web Service**. Wait for the Docker build and deployment to finish (~3–6 minutes on Free tier).

## Step 6: Verify the `/health` Endpoint
Open:
```text
https://YOUR-RENDER-BACKEND-URL/health
```
You should see JSON with `"status": "ok"`.

## Step 7: Copy the Generated Render HTTPS URL
Copy your live URL (e.g., `https://synorapulse-api.onrender.com`).

## Step 8: Update Frontend `.env.production`
Update `/home/tejas/synorapulse-360/.env.production`:
```env
VITE_API_BASE_URL=https://YOUR-RENDER-BACKEND-URL
```

## Step 9: Build & Deploy Firebase Hosting
```bash
cd /home/tejas/synorapulse-360
npm run build
npx firebase-tools deploy --only hosting
```

> **Free tier note:** Render Free Web Services sleep after ~15 minutes of inactivity. The first request after sleep may take 20–50 seconds to wake up.
