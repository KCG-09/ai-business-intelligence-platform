# Repair notes

This archive preserves the supplied `.env` file and its configured credentials unchanged.
Keep this ZIP private because it contains secrets. Do not upload it to GitHub or share it publicly.

## Changes made
- Fixed malformed `/api/ml/anomaly-detection` route registration in `server.ts`.
- Changed `/api/analytics/kpis` to load the authenticated user's dataset records from PostgreSQL (or use the built-in public demo dataset).
- Kept audit-log retrieval backed by PostgreSQL.
- Ensured `AuditLogModal` accepts the app's token and sends `Authorization: Bearer <token>`.
- Removed the fake default frontend user/token so protected APIs are called only after a real login.
- Removed the insecure hard-coded JWT fallback; startup now requires `JWT_SECRET` (32+ characters).
- Restricted CORS to origins listed in `CORS_ORIGINS`.
- Made the Node server use the configured `PORT`.

## Run locally on Windows
1. Extract this folder.
2. Open PowerShell in the project folder.
3. Run `npm ci`.
4. Run `npm run dev`.
5. Open `http://localhost:3000/` and sign in with your existing account.

## Verification status and limitations
Static source checks confirmed the repair invariants above. A full `npm run build`, Python test suite, and live PostgreSQL/API integration test could not be completed in this environment because dependency installation did not finish. Therefore this archive is a repaired candidate, not a certified production-ready release.

The project still contains two backend implementations (the Node/Express `server.ts` app used by the current local workflow and a separate FastAPI backend under `backend/`). Their routes, migrations, and deployment configurations need a dedicated end-to-end deployment test before choosing one as the production backend. Some ML and Ask Data routes still read from the in-memory `userDatasets` map and must be migrated to PostgreSQL before uploaded datasets will work reliably across server restarts in those features.
