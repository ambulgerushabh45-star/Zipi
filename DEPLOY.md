# ZIPI Deployment

## Frontend - Vercel

1. Import the repository as a Vite project.
2. Set build command to `npm run build`, output directory to `dist`, and Node.js 18+.
3. Set `VITE_API_URL` to the HTTPS backend URL, for example `https://api.example.com`.
4. Set `VITE_FRONTEND_ORIGIN` to the public frontend URL.
5. Deploy. `vercel.json` serves `index.html` for SPA routes and rewrites `/api/*` to the backend.

**Important:** Add the API rewrite to `vercel.json` BEFORE the SPA fallback (see `vercel.json.diff`):
```json
{
  "rewrites": [
    { "source": "/api/(.*)", "destination": "https://YOUR-BACKEND-URL/api/$1" },
    { "source": "/((?!videos/|brand/|products/).*)", "destination": "/index.html" }
  ]
}
```

## Frontend - Netlify

1. Import the repository and set build command `npm run build`, publish directory `dist`.
2. Set the same `VITE_*` environment variables.
3. Add this SPA redirect rule to `public/_redirects` if it is not already generated:
   `/* /index.html 200`
4. Add a proxy rewrite for `/api/*` to your backend URL in `netlify.toml`:
   ```toml
   [[redirects]]
     from = "/api/*"
     to = "https://YOUR-BACKEND-URL/api/:splat"
     status = 200
     force = true
   ```

## Backend - Render, Railway, or any Node host

1. Create a Node web service with `backend` as the root directory.
2. Set build command to `npm install`.
3. Set start command to `npm start`.
4. **REQUIRED environment variables** (the server will NOT start without these):

| Variable | Description | Example |
|----------|-------------|---------|
| `MONGODB_URI` | MongoDB Atlas connection string | `mongodb+srv://user:pass@cluster.mongodb.net/zipi` |
| `JWT_ACCESS_SECRET` | **64+ hex chars** - access token signing key | Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `JWT_REFRESH_SECRET` | **64+ hex chars** - refresh token signing key | Generate same way |
| `CODE_PEPPER` | **64+ hex chars** - HMAC pepper for email codes | Generate same way |
| `CLIENT_ORIGIN` | Your Vercel frontend URL (exact, with scheme) | `https://zipi-drones.vercel.app` |
| `NODE_ENV` | Set to `production` | `production` |

5. **OPTIONAL but recommended environment variables:**

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Port (usually set by platform) | `5000` |
| `BLOCK_ROLE_EMAILS` | Block admin@/info@/test@ for signups | `false` |
| `ADMIN_EMAIL` | Email for admin creation script | `admin@yourdomain.com` |
| `COOKIE_DOMAIN` | Apex domain for cross-subdomain cookies | `.yourdomain.com` |
| `SMTP_HOST` | SMTP server for notifications | `smtp.gmail.com` |
| `SMTP_PORT` | SMTP port | `587` |
| `SMTP_USER` | SMTP username (email) | `your-email@gmail.com` |
| `SMTP_PASS` | SMTP password / App Password | `16-char-app-password` |
| `SUPERVISOR_EMAIL` | Where to send admin notifications | `supervisor@yourdomain.com` |
| `SEND_CUSTOMER_CONFIRMATION` | Email receipts to customers | `true` |
| `PUBLIC_APP_URL` | Public frontend URL for emails | `https://yourdomain.com` |
| `LOGO_URL` | Logo URL for emails | `https://yourdomain.com/logo.png` |

6. **Generate secrets locally, then paste into your hosting dashboard:**
   ```bash
   # Run each once and copy the output:
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   # → Use for JWT_ACCESS_SECRET
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   # → Use for JWT_REFRESH_SECRET
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   # → Use for CODE_PEPPER
   ```

7. **Deploy backend first**, note its HTTPS URL (e.g., `https://zipi-api.onrender.com`).
8. **Update frontend `vercel.json`** with that backend URL in the `/api/*` rewrite.
9. **Deploy frontend** to Vercel.
10. **Create admin account** (run once after deploy):
    ```bash
    # In backend host shell or locally pointing to production DB:
    ADMIN_EMAIL=admin@yourdomain.com \
    NODE_ENV=production \
    node backend/scripts/create-admin.js --confirm-production
    # Prompts for password (hidden), creates/updates admin with role='admin', emailVerified=true
    ```

## Testing Checklist (on preview branch first)

- [ ] Backend `/api/health` returns `{ "ok": true, "db": "connected" }`
- [ ] Frontend loads, no console errors
- [ ] Sign up with `@mailinator.com` → rejected ("Please use a valid, permanent email address")
- [ ] Sign up with real email → receives code in dev console → verify → login works
- [ ] Wrong code 5 times → "Too many attempts"
- [ ] Wrong password 5 times → "Account temporarily locked"
- [ ] `/me` returns user profile after login
- [ ] Refresh token rotates on `/auth/refresh`
- [ ] Reusing old refresh token → 401 "Session invalidated"
- [ ] Logout clears cookies
- [ ] CSRF-less POST to `/auth/logout` → 403
- [ ] NoSQL injection body (`{ "$ne": null }`) → 400
- [ ] Admin route (`/admin/inquiries`) → 403 for client, 200 for admin
- [ ] Cookies: `access_token` (Path=/), `refresh_token` (Path=/api/auth), both HttpOnly, SameSite=Lax, Secure in production

## Security Notes

- Never commit `.env`, `.env.local`, SMTP passwords, MongoDB URIs, admin keys, or JWT secrets.
- Generate all secrets locally with the crypto command above; paste into hosting dashboard only.
- In production, `x-admin-key` header is IGNORED; admin routes require JWT with `role: 'admin'`.
- The server refuses to start if any required secret is missing or shorter than 32 bytes (64 hex chars).
- Audit logs are minimal: event type, user ID, timestamp, IP hash (SHA-256 truncated). No passwords, codes, or tokens logged.

## Local Development Database

For local development without a hosted MongoDB, an embedded database is provided:

```bash
# Terminal 1: Start embedded MongoDB (persistent data in backend/.dev-data)
cd backend && npm run dev:db

# Terminal 2: Start backend (connects to mongodb://127.0.0.1:27017/zipi_dev)
cd backend && npm run dev
```

- **dev:db** is for local development ONLY.
- Production uses a hosted MongoDB (Atlas) via `MONGODB_URI` set in the hosting dashboard.
- Data persists in `backend/.dev-data/` (git-ignored) using wiredTiger storage engine.
- First run downloads MongoDB binaries (~100 MB) — requires internet.