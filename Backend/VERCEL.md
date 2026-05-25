# Deploying Backend to Vercel

## Project settings

- **Root Directory:** `Backend`
- **Framework Preset:** Other
- Install command runs automatically (`npm install`)

## Required environment variables

Copy from `.env.example` and set in Vercel → Settings → Environment Variables:

| Variable | Notes |
|----------|--------|
| `MONGODB_URI` | MongoDB Atlas with `/resqaahar` in path |
| `JWT_SECRET` | Strong random string |
| `CLIENT_ORIGIN` | Your frontend URL(s), comma-separated |
| `PYTHON_SERVICE_URL` | Public Compute service URL |
| `INTERNAL_SERVICE_SECRET` | Same as Compute |
| `CRON_SECRET` | Random string; Vercel Cron sends this as `Authorization: Bearer …` |
| `CLOUDINARY_*` | File uploads |
| `RESEND_*`, `CLIENT_URL` | Email |

## One-time database setup

Run locally against Atlas (with `MONGODB_URI` in `.env`):

```bash
cd Backend
npm install
npm run migrate
npm run seed
```

## Cron jobs

`vercel.json` runs every minute:

- `GET /api/internal/cron/spoil-expired`
- `GET /api/internal/cron/idle-revoke`

Protected by `CRON_SECRET` (falls back to `INTERNAL_SERVICE_SECRET`).


## Health checks

- `GET /health`
- `GET /health/db`

## Local development

```bash
npm run dev
```

Uses `src/index.js` (long-running Express). Cron: call internal routes manually or rely on Vercel in production.
