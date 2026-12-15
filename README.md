# AIU Scout Tracker

Web application for registering and managing the **AIU Rovers** (جوالة جامعة العلمين الدولية), the scouts group at **Alamein International University (AIU)**, built with Node.js, Express, PostgreSQL (hosted on [Neon](https://neon.tech)), and plain HTML/CSS/JavaScript.

The interface uses a campsite theme built around the AIU Rovers emblem: a night-sky scene with tents, pines and an animated campfire on public pages, and a navy/canvas admin portal with a topographic-map background. All artwork is local SVG/PNG in `public/images/` (no external fonts or CDNs).

---

## Features

- **Public Scout Signup (`/`)**: Collects full name, college ID, university email (restricted to `ALLOWED_EMAIL_DOMAIN`), and phone number (normalized to `+20...`). Automatically assigns the default `Scout` rank and shows a confirmation page with an optional WhatsApp group link (clicking it marks the scout as `invited`).
- **Protected Admin Portal (`/login.html` → `/admin.html`)**:
  - **Scouts**: Full-field live search, view/edit modal, inline or modal rank assignment, in-page delete confirmation, CSV export, multi-select WhatsApp `wa.me` invites (marking status as `invited`), and one-click phone number copying.
  - **Ranks**: Add, rename, reorder, and delete ranks (blocks deleting ranks currently assigned to scouts).
  - **Admins**: Add admins with a one-time temporary password (forced change on first login); prevents deleting yourself or the last admin.
  - **Settings**: Change the WhatsApp group link instantly (stored in the database).
- **Automatic Database Migrations**: SQL files in `migrations/` run automatically in transactions on server startup.

---

## Running Locally on Windows

### 1. Easiest Way to Get a PostgreSQL Database for Testing

Choose whichever option is easiest for you:

- **Option A — Docker Desktop (Recommended)**:
  1. Install [Docker Desktop for Windows](https://www.docker.com/products/docker-desktop/).
  2. In the project folder, run:
     ```powershell
     docker compose up -d postgres
     ```
  3. Use `DATABASE_URL=postgres://postgres:postgres@localhost:5432/scout_tracker` in `.env`.

- **Option B — Free Cloud PostgreSQL (No local install)**:
  1. Create a free database on [Neon](https://neon.tech) (recommended, used in production) or [Render PostgreSQL](https://render.com).
  2. In the Neon console, open **Connect**, copy the **direct** connection string (host without `-pooler`), and paste it as `DATABASE_URL` in `.env`. It already contains `sslmode=require`, which the app upgrades to full certificate verification. `DATABASE_SSL` is only needed for databases whose URL has no `sslmode`.

- **Option C — PostgreSQL Windows Installer**:
  1. Install PostgreSQL from [postgresql.org/download/windows](https://www.postgresql.org/download/windows/).
  2. Create a database named `scout_tracker` (e.g., via pgAdmin or `createdb -U postgres scout_tracker`).

### 2. Run the App Locally

```powershell
# 1. Install dependencies
npm install

# 2. Create your .env file from the template and edit the values
Copy-Item .env.example .env

# 3. Start the server (migrations and initial admin run automatically)
npm start
```

Open `http://localhost:3000` for the signup page and `http://localhost:3000/login.html` for the admin login.

---

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `DATABASE_URL` | **Yes** | — | PostgreSQL connection string (e.g. `postgres://user:pass@host:5432/scout_tracker`) |
| `DATABASE_SSL` | No | `false` | Set to `true` only when `DATABASE_URL` has no `sslmode` and the server uses a self-signed certificate (SSL without CA verification). Ignored when the URL sets `sslmode` (e.g. Neon) |
| `PORT` | No | `3000` | Port the HTTP server listens on |
| `NODE_ENV` | No | `development` | Set to `production` in deployed environments (enables `secure` session cookies) |
| `SESSION_SECRET` | **Yes (prod)** | Random in dev | Long random string used to sign session cookies |
| `ADMIN_EMAIL` | First run | — | Email for the initial admin created automatically when `admins` is empty |
| `ADMIN_PASSWORD` | First run | — | Password for the initial admin created when `admins` is empty |
| `ADMIN_FULL_NAME` | No | `AIU Scouts Admin` | Display name for the initial admin |
| `ALLOWED_EMAIL_DOMAIN` | **Yes** | `[FILL IN THE AIU EMAIL DOMAIN]` | Domain required for scout college emails (e.g. `aiu.edu.eg`) |
| `WHATSAPP_GROUP_INVITE_URL` | No | Empty | Official WhatsApp group invite link shown after signup and used in admin invites |

---

## Deploying to Vercel (recommended, always on)

The app runs on Vercel as a serverless function (`api/index.js`), with the files in `public/` served from Vercel's CDN and the database on Neon. Every push to GitHub redeploys automatically.

1. Sign in at [vercel.com](https://vercel.com) with your GitHub account.
2. **Add New → Project**, import the `scout-tracker` repository. Leave the framework preset as **Other**; `vercel.json` configures everything else.
3. Under **Environment Variables** add:
   - `DATABASE_URL`: the Neon **pooled** connection string (host contains `-pooler`), best for serverless.
   - `SESSION_SECRET`: a long random string.
   - `NODE_ENV` = `production`, `ALLOWED_EMAIL_DOMAIN` = `aiu.edu.eg`, plus `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_FULL_NAME` and optionally `WHATSAPP_GROUP_INVITE_URL`.
4. Click **Deploy**. Migrations run automatically on the first request.
5. Production deploys come from the branch set in **Settings → Git → Production Branch** (default `main`).

Note: the login/signup rate limits are kept in memory per serverless instance, so on Vercel they are best-effort.

### Changing the WhatsApp group link

Any admin can change it from the portal, with no redeploy needed:

1. Log in and open **Settings** (top navigation).
2. In WhatsApp, open the group → group name → **Invite via link** → **Copy link**.
3. Paste it into **Group invite link** and click **Save link**. New scouts see it immediately, and it is used in the invite messages on the Scouts page.

**Remove link** hides the "Join the WhatsApp group" button. **Use server default** goes back to the `WHATSAPP_GROUP_INVITE_URL` environment variable, which is only used until an admin saves a link. Only `https://` WhatsApp links (`chat.whatsapp.com`, `wa.me`) are accepted.

### Registration QR code

`public/images/register-qr.png` / `.svg` open the registration form, and `/join-qr.html` is a printable "Scan to join" poster. If the site's address changes, regenerate them:

```powershell
npm run qr -- https://your-new-address.vercel.app/
```

(PNG export also needs `npm i -D sharp`; the SVG is always produced and is best for printing.)

## Step-by-Step Render Deployment

1. Push this repository to a GitHub/GitLab repository (`.env` is in `.gitignore` and must never be committed).
2. Log in to [Render](https://render.com) and click **New + → Blueprint**.
3. Connect your repository; Render reads `render.yaml` and creates both the web service (`aiu-scout-tracker`) and the PostgreSQL database (`scout-tracker-db`).
4. When prompted for environment variables, fill in:
   - `ADMIN_EMAIL` (your email)
   - `ADMIN_PASSWORD` (a strong password)
   - `ALLOWED_EMAIL_DOMAIN` (your AIU student email domain, e.g. `aiu.edu.eg`)
   - `WHATSAPP_GROUP_INVITE_URL` (your WhatsApp group invite URL, if ready)
5. Click **Apply** and wait for the build to complete. Render checks `/api/health` automatically.
6. Visit your Render URL (`https://<service-name>.onrender.com`) and verify `/login.html` works with your `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

---

## Attaching Your Own Domain

1. In the Render dashboard, open your **aiu-scout-tracker** web service.
2. Go to **Settings → Custom Domains** and click **Add Custom Domain**.
3. Enter your domain (for example, `scouts.aiu.edu.eg`).
4. In your DNS provider (or university IT DNS panel), add the **CNAME** (or **A**) record shown by Render pointing to your `.onrender.com` hostname.
5. Wait for DNS propagation; Render provisions and renews the TLS/HTTPS certificate automatically.

---

## Exporting a Backup

### Option 1: Export Scouts as CSV (from Admin UI)
1. Log in to `/admin.html`.
2. Click **Export CSV** to download `aiu-scouts.csv` (includes all scout fields).

### Option 2: Full PostgreSQL Database Backup (`pg_dump`)
- **From Docker**:
  ```bash
  docker compose exec -T postgres pg_dump -U postgres scout_tracker > scout_tracker_backup.sql
  ```
- **From Render or remote PostgreSQL** (using the External Database URL):
  ```bash
  pg_dump "$EXTERNAL_DATABASE_URL" --no-owner --no-acl -f scout_tracker_backup.sql
  ```
- **To restore a `.sql` backup**:
  ```bash
  psql "$DATABASE_URL" -f scout_tracker_backup.sql
  ```

---

## Adding an Admin

1. Sign in at `/login.html` as an existing admin.
2. Open **Admins** in the top navigation (`/admin/admins`).
3. Enter the new admin's **Full Name** and **Email**, then click **Add Admin**.
4. Copy the one-time **Temporary Password** from the modal and send it securely to the new admin.
5. On their first login, the new admin is required to set their own permanent password before accessing any data.

---

## Moving from Render to a Local University Server (2 Steps)

When the university IT team wants to host the app on-premises using `docker-compose.yml`:

1. **Set `DATABASE_URL`** (and your production variables in a `.env` file alongside `docker-compose.yml`, or keep the default local PostgreSQL `DATABASE_URL` inside `docker-compose.yml`).
2. **Run Docker Compose**:
   ```bash
   docker compose up -d --build
   ```

*(If migrating existing data from Render, export a backup with `pg_dump` and restore it into the local PostgreSQL container before or after startup.)*
