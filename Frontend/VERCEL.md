# Frontend on Vercel + Railway API

## Why local works but Vercel does not

- **Local:** `Frontend/.env` sets `VITE_API_URL` → calls Railway.
- **Vercel:** `.env` is **not** deployed (gitignored). Variables must be set in the **Vercel dashboard** and the app **rebuilt**.

If `VITE_API_URL` is missing at build time, the app used to call `https://your-app.vercel.app/api/...` (wrong host).

## Fix (required)

### 1. Vercel → Project → Settings → Environment Variables

Add for **Production** (and Preview if you use preview URLs):

| Name | Value |
|------|--------|
| `VITE_API_URL` | `https://resqaahar-backend-production.up.railway.app` |
| `VITE_SOCKET_URL` | `https://resqaahar-backend-production.up.railway.app` |


### 2. Redeploy

**Deployments** → latest deployment → **⋯** → **Redeploy** (must rebuild after env change).

`VITE_*` values are baked in at **build** time, not runtime.

### 3. Railway CORS

**Railway** → backend service → **Variables**:

```
CLIENT_ORIGIN=https://YOUR-APP.vercel.app,http://localhost:8080
```

Use your exact Vercel URL (no trailing slash). Redeploy Railway after changing.

### 4. Verify in browser

On the live site, DevTools → Network → any `/api/...` request should go to:

`https://resqaahar-backend-production.up.railway.app/api/...`

Not `https://YOUR-APP.vercel.app/api/...`.
