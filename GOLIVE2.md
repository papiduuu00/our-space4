# GOLIVE2 — Run Our Space entirely yourself, on a **paid** server ☁️🤍

Same idea as [GOLIVE.md](./GOLIVE.md): the **whole site on one cloud server you
own** — website, database, logins, **and every uploaded photo**. All of your
captured data (database records, images, events, notes, shopping lists, savings,
everything) is stored on **your** server, not on anyone else's platform.

The difference here: instead of Oracle's free tier, you use a small **paid**
server (**Hetzner Cloud, about €4–5/month**). It's more reliable, always
available, and noticeably simpler to set up (no fiddly firewall steps). If you'd
prefer completely free, use [GOLIVE.md](./GOLIVE.md) instead.

You control everything from the `our-space3` folder in this project.

---

## The big picture

Three things run on your one server:

| Piece | What it does |
|-------|--------------|
| **Supabase** | Logins + database + photo storage (your data, on your server) |
| **Our Space** | The website itself |
| **Caddy** | Gives the site HTTPS and connects your domain automatically |

You'll need:

- A **Hetzner Cloud** account (**https://www.hetzner.com/cloud**).
- Your **domain name** (you buy this).
- A terminal on your computer (the **Terminal** app on Mac).
- ~1 hour the first time.

---

## Step 1 — Create your server

1. Create an **SSH key** on your computer (your password-less login). In Terminal:
   ```bash
   ssh-keygen -t ed25519 -f ~/.ssh/ourspace -N ""
   cat ~/.ssh/ourspace.pub
   ```
   Copy the printed line (starts with `ssh-ed25519`).
2. In the Hetzner Cloud Console: **New project → Add Server**.
   - **Location:** one near you (e.g. Nuremberg/Falkenstein/Helsinki).
   - **Image:** **Ubuntu 22.04**.
   - **Type:** **CX22** (2 vCPU, 4 GB RAM) — plenty, ~€4.5/month.
   - **SSH keys:** click *Add SSH key* and paste the line from step 1.
   - Create the server, then copy its **IP address**.
3. Ports 80 and 443 are open by default on Hetzner — nothing else to configure.
   *(Optional: you can add a Hetzner **Firewall** later that allows 22, 80, 443.)*

---

## Step 2 — Point your domain at the server

In your domain provider's DNS settings, add two **A records** (both point to your
server's IP):

| Type | Name | Value |
|------|------|-------|
| A | `ourspace` (→ ourspace.yourdomain.com) | your server IP |
| A | `api` (→ api.yourdomain.com) | your server IP |

DNS can take a few minutes to take effect.

---

## Step 3 — Connect to the server

In Terminal (replace `SERVER_IP`):

```bash
ssh -i ~/.ssh/ourspace root@SERVER_IP
```

Type `yes` if asked to trust it. (Hetzner's Ubuntu logs you in as `root`.)

---

## Step 4 — Install Docker

```bash
curl -fsSL https://get.docker.com | sh
```

That's it — no firewall commands needed on Hetzner.

---

## Step 5 — Install Supabase (your database + logins + storage)

```bash
git clone --depth 1 https://github.com/supabase/supabase
cd supabase/docker
cp .env.example .env
```

Edit `.env` (`nano .env`) and set:

- `POSTGRES_PASSWORD` — a long random password (make one up).
- `JWT_SECRET` — a random string of **at least 32 characters**.
- `ANON_KEY` and `SERVICE_ROLE_KEY` — generate them from your `JWT_SECRET` using
  the generator at **https://supabase.com/docs/guides/self-hosting#api-keys**.
- `DASHBOARD_USERNAME` / `DASHBOARD_PASSWORD` — a login for the admin panel.
- `SITE_URL` → `https://ourspace.yourdomain.com`
- `API_EXTERNAL_URL` → `https://api.yourdomain.com`
- `SUPABASE_PUBLIC_URL` → `https://api.yourdomain.com`

Save (`Ctrl+O`, `Enter`, `Ctrl+X`) and start it:

```bash
docker compose up -d
```

---

## Step 6 — Load the database and create your two logins

1. Open **Supabase Studio**. Once the website is up (Step 7) it's at
   `https://api.yourdomain.com` (log in with your `DASHBOARD_USERNAME` /
   `DASHBOARD_PASSWORD`). Before that you can use `http://SERVER_IP:8000`.
2. **SQL Editor → New query:** paste all of `our-space3/supabase/schema.sql` and
   **Run**. This creates every table, the security rules, live-sync, and the
   three photo storage buckets.
3. **Authentication → Users → Add user:** create **Kinga** and **Dávid**, ticking
   **Auto Confirm User** each time.
4. **Authentication → Providers → Email:** turn **off** “Allow new users to sign
   up”.

---

## Step 7 — Deploy the website

Get the `our-space3` folder onto the server (publish it to a **private GitHub
repo** first — see `UPDATE.md`, and keep `node_modules` git-ignored), then:

```bash
cd ~
git clone https://github.com/YOURNAME/our-space3
cd our-space3/deploy
cp .env.example .env
nano .env
```

Fill the `deploy/.env`:

- `SITE_DOMAIN=ourspace.yourdomain.com`
- `API_DOMAIN=api.yourdomain.com`
- `NEXT_PUBLIC_SUPABASE_URL=https://api.yourdomain.com`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY=` the **ANON_KEY** from your Supabase `.env`.

Build and start (Caddy fetches free HTTPS certificates for both domains):

```bash
docker compose up -d --build
```

---

## Step 8 — Open your site 🎉

Go to **https://ourspace.yourdomain.com**, sign in, and enjoy. Every login, every
record, and every photo is stored on **your** server.

---

## Living with it

- **Status:** `docker compose ps` (in `~/supabase/docker` and
  `~/our-space3/deploy`).
- **Auto-restart on reboot:** both stacks use `restart: unless-stopped`.
- **Update the website:** `cd ~/our-space3 && git pull && cd deploy && docker compose up -d --build`.
- **Update the database:** paste new `migration-*.sql` into Studio's SQL Editor.
- **Back up everything (important!):** your data and photos are in Docker volumes
  under `~/supabase/docker`:
  ```bash
  cd ~/supabase/docker
  sudo tar czf ~/ourspace-backup-$(date +%F).tgz volumes/db volumes/storage
  ```
  Download it to your computer with `scp`. Hetzner can also take automatic server
  **Backups/Snapshots** (a small add-on in the console) for whole-server safety.

## Cost

- Server: **~€4–5/month** (Hetzner CX22).
- Domain: whatever you paid for it.
- Optional Hetzner backups: ~20% of the server price.
