# Production Deployment Guide: AI Business Intelligence Platform

This repository provides an enterprise-grade AI Business Intelligence Platform built with:
- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS + Recharts
- **Backend**: FastAPI (Python 3.11) + SQLAlchemy + Scikit-Learn + Statsmodels
- **Database**: PostgreSQL 16 with Alembic schema migrations
- **AI Business Analyst**: Google Gemini API (`gemini-3.8-flash`) with database verification
- **Deployment Targets**: Render / Railway (Backend + DB), Vercel (Frontend), Docker Compose (Local/Self-hosted)

---

## 1. Required Environment Variables

Configure these in your cloud host settings or `.env` file:

| Variable | Description | Required | Example |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | PostgreSQL connection string | Yes | `postgresql://user:pass@host:5432/dbname` |
| `JWT_SECRET` | 256-bit cryptographic secret for tokens | Yes | `min-32-chars-random-secret-key-1234` |
| `GEMINI_API_KEY` | Google Gemini API Key | Recommended | `AIzaSy...` |
| `PORT` | Service binding port | Cloud Default | `8000` (FastAPI) / `3000` (Node/Preview) |
| `NODE_ENV` | Environment identifier | Yes | `production` |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins | Yes | `https://my-bi-app.vercel.app` |
| `VITE_API_URL` | Base API URL in Frontend | Optional | `/api` |

---

## 2. Local Full-Stack Run with Docker Compose

Run the complete stack (PostgreSQL + FastAPI backend + React frontend):

```bash
# 1. Clone repository
git clone https://github.com/your-org/ai-bi-platform.git
cd ai-bi-platform

# 2. Configure environment
cp .env.example .env

# 3. Launch PostgreSQL, FastAPI, and React
docker compose up --build -d

# 4. Check services
docker compose ps
curl http://localhost:8000/health
```

- Frontend: `http://localhost:3000`
- FastAPI Swagger UI: `http://localhost:8000/docs`
- PostgreSQL Port: `localhost:5432`

---

## 3. Cloud Backend Deployment: Render

1. Create an account at [render.com](https://render.com).
2. Connect your GitHub repository.
3. Choose **Blueprint** deployment using `render.yaml`, or create manually:
   - **PostgreSQL Database**:
     - Name: `bi-analytics-postgres`
     - Database: `bi_analytics_db`
     - User: `bi_user`
   - **Web Service**:
     - Environment: `Python`
     - Build Command: `pip install -r backend/requirements.txt && alembic upgrade head`
     - Start Command: `uvicorn backend.main:app --host 0.0.0.0 --port $PORT`
     - Health Check Path: `/health`
4. Set Environment Variables:
   - `DATABASE_URL`: Linked from Render PostgreSQL
   - `JWT_SECRET`: Random 32+ character string
   - `GEMINI_API_KEY`: Your Gemini API Key

---

## 4. Cloud Backend Deployment: Railway

1. Install Railway CLI: `npm install -g @railway/cli`
2. Run in project directory:
   ```bash
   railway login
   railway init
   railway add --database postgres
   railway up
   ```
3. Set variables in Railway Dashboard:
   - `JWT_SECRET`, `GEMINI_API_KEY`, `CORS_ORIGINS`
4. The included `railway.json` automatically runs `alembic upgrade head` before booting Uvicorn.

---

## 5. Cloud Frontend Deployment: Vercel

1. Push code to GitHub.
2. In [Vercel Dashboard](https://vercel.com), click **Add New Project** and import the repo.
3. Framework Preset: **Vite**.
4. Build Command: `npm run build`
5. Output Directory: `dist`
6. In `vercel.json`, replace `https://YOUR_BACKEND_SERVICE_URL.onrender.com` with your live FastAPI backend URL.
7. Click **Deploy**.

---

## 6. Database Migrations (Alembic)

Run migrations directly:

```bash
# Apply migrations to latest schema version
alembic upgrade head

# Rollback one migration
alembic downgrade -1

# Generate a new migration after editing models.py
alembic revision --autogenerate -m "add_new_metric_column"
```

---

## 7. Automated Verification & Testing

```bash
# Run backend pytest suite
pytest backend/tests -v

# Run frontend TypeScript type checking
npm run lint

# Build production bundles
npm run build
```
