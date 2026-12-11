# ZIPI Deployment

## Frontend - Vercel

1. Import the repository as a Vite project.
2. Set build command to `npm run build`, output directory to `dist`, and Node.js 18+.
3. Set `VITE_API_URL` to the HTTPS backend URL, for example `https://api.example.com`.
4. Set `VITE_FRONTEND_ORIGIN` to the public frontend URL.
5. Deploy. `vercel.json` serves `index.html` for SPA routes.

## Frontend - Netlify

1. Import the repository and set build command `npm run build`, publish directory `dist`.
2. Set the same `VITE_*` environment variables.
3. Add this SPA redirect rule to `public/_redirects` if it is not already generated:

   `/* /index.html 200`

## Backend - Render or Railway

1. Create a Node web service with `server` as the root directory.
2. Set build command to `npm install`.
3. Set start command to `npm start`.
4. Configure:
   - `PORT` using the platform-provided port (Render/Railway usually set this automatically)
   - `NODE_ENV=production`
   - `MONGODB_URI=<MongoDB Atlas connection URI>`
   - `CLIENT_ORIGIN=https://your-frontend-domain.example`
   - `PUBLIC_APP_URL=https://your-frontend-domain.example`
   - `LOGO_URL=https://your-frontend-domain.example/zipi-logo-full.png`
   - `ADMIN_KEY=<strong random secret>`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SUPERVISOR_EMAIL`
   - `SEND_CUSTOMER_CONFIRMATION=false`
5. Attach the service to a custom HTTPS domain or use the platform HTTPS domain.

Never commit `.env`, `.env.local`, SMTP passwords, MongoDB URIs, or admin keys.
