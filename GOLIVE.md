# GOLIVE — Run Our Space entirely yourself, for **free** ☁️🤍

This guide sets up the **whole site on one cloud server that you own and
control** — the website, the database, the logins, *and* your uploaded photos.
Nothing lives on anyone else's platform. It uses **Oracle Cloud's Always Free**
tier, so the server costs **€0/month**. You only pay for your domain name.

> **Honest heads-up:** this is more involved than the Vercel + Supabase route in
> `UPDATE.md`. You'll copy-paste commands into a terminal. Go slowly, do the
> steps in order, and it works. Budget **1–2 hours** the first time. If you'd
> rather pay a few euros for a smoother, more reliable server, use
> **[GOLIVE2.md](./GOLIVE2.md)** instead — the steps are almost identical.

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

- A free **Oracle Cloud** account (sign-up asks for a card to verify identity;
  the Always Free resources are genuinely not charged).
- Your **domain name** (you buy this).
- A terminal on your computer (the **Terminal** app on Mac).

---

## Step 1 — Create your free server

1. Sign up at **https://www.oracle.com/cloud/free/** and sign in to the Console.
2. Create an **SSH key** on your computer first (this is your password-less login
   to the server). In Terminal:
   ```bash
   ssh-keygen -t ed25519 -f ~/.ssh/ourspace -N ""
   cat ~/.ssh/ourspace.pub
   ```
   Copy the line it prints (starts with `ssh-ed25519`).
3. In the Oracle Console: **☰ Menu → Compute → Instances → Create instance**.
   - **Image:** Canonical **Ubuntu 22.04**.
   - **Shape:** click *Change shape* → **Ampere (ARM)** → `VM.Standard.A1.Flex`,
     set **2 OCPUs** and **12 GB** memory (well within Always Free of 4/24).
     *If Oracle says ARM capacity is unavailable in your region, either pick
     `VM.Standard.E2.1.Micro` (Always Free AMD) or try a different Availability
     Domain / region.*
   - **Add SSH keys:** choose *Paste public keys* and paste the line from step 2.
   - Click **Create**. When it's running, copy its **Public IP address**.
4. **Open the web ports.** Oracle blocks them by default, in two places:
   - **Cloud firewall:** on the instance page, click the **Virtual Cloud
     Network → Security List → Add Ingress Rules**. Add two rules:
     Source `0.0.0.0/0`, IP Protocol **TCP**, Destination port **80**; and the
     same for port **443**.
   - *(The server's own firewall is handled by a command in Step 4.)*

---

## Step 2 — Point your domain at the server

In your domain provider's DNS settings, add two **A records** (both point to your
server's Public IP):

| Type | Name | Value |
|------|------|-------|
| A | `ourspace` (→ ourspace.yourdomain.com) | your server IP |
| A | `api` (→ api.yourdomain.com) | your server IP |

*(You can use any names; just remember which is the site and which is the API.)*
DNS can take a few minutes to a couple of hours to take effect.

---

## Step 3 — Connect to the server

In Terminal (replace `SERVER_IP`):

```bash
ssh -i ~/.ssh/ourspace ubuntu@SERVER_IP
```

Type `yes` if asked to trust it. You're now "on" the server.

---

## Step 4 — Install Docker + open the server's own firewall

Paste this whole block:

```bash
# Open the web ports on the server itself
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save

# Install Docker
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
```

Then log out and back in so Docker permissions apply:

```bash
exit
ssh -i ~/.ssh/ourspace ubuntu@SERVER_IP
```

---

## Step 5 — Install Supabase (your database + logins + storage)

```bash
git clone --depth 1 https://github.com/supabase/supabase
cd supabase/docker
cp .env.example .env
```

Now edit the `.env` file (`nano .env`) and set these values:

- `POSTGRES_PASSWORD` — a long random password (make one up).
- `JWT_SECRET` — a random string of **at least 32 characters**.
- `ANON_KEY` and `SERVICE_ROLE_KEY` — these are generated from your `JWT_SECRET`.
  Open **https://supabase.com/docs/guides/self-hosting#api-keys**, paste your
  `JWT_SECRET` into the generator there, and copy out the two keys.
- `DASHBOARD_USERNAME` and `DASHBOARD_PASSWORD` — a login for the admin panel.
- `SITE_URL` → `https://ourspace.yourdomain.com`
- `API_EXTERNAL_URL` → `https://api.yourdomain.com`
- `SUPABASE_PUBLIC_URL` → `https://api.yourdomain.com`

Save (in nano: `Ctrl+O`, `Enter`, `Ctrl+X`), then start it:

```bash
docker compose up -d
```

Give it a minute or two to download and start.

---

## Step 6 — Load the database and create your two logins

1. Start the website + HTTPS first so your `api.` domain works (Step 7 below),
   **or** temporarily open Studio at `http://SERVER_IP:8000` (log in with the
   `DASHBOARD_USERNAME` / `DASHBOARD_PASSWORD` you set).
2. In **Supabase Studio → SQL Editor → New query**, open
   `our-space3/supabase/schema.sql`, paste it all, and **Run**. This creates
   every table, the security rules, live-sync, and the three photo buckets.
3. **Authentication → Users → Add user → Create new user**: create one for
   **Kinga** and one for **Dávid**, ticking **Auto Confirm User** each time.
4. **Authentication → Providers → Email:** turn **off** “Allow new users to
   sign up”, so only your two accounts exist.

---

## Step 7 — Deploy the website

Get the `our-space3` folder onto the server. Easiest: publish it to a **private
GitHub repo** (see `UPDATE.md`, and make sure `node_modules` is git-ignored),
then on the server:

```bash
cd ~
git clone https://github.com/YOURNAME/our-space3
cd our-space3/deploy
cp .env.example .env
nano .env
```

Fill the `.env` in `deploy/`:

- `SITE_DOMAIN=ourspace.yourdomain.com`
- `API_DOMAIN=api.yourdomain.com`
- `NEXT_PUBLIC_SUPABASE_URL=https://api.yourdomain.com`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY=` the **ANON_KEY** from your Supabase `.env`.

Then build and start it (Caddy automatically fetches free HTTPS certificates for
both domains):

```bash
docker compose up -d --build
```

---

## Step 8 — Open your site 🎉

Go to **https://ourspace.yourdomain.com**. You should see the Our Space login.
Sign in with one of the accounts you created. Everything — logins, data, and
every photo you upload — now lives on **your** server.

---

## Living with it

- **See what's running:** `docker compose ps` (run it in each folder:
  `~/supabase/docker` and `~/our-space3/deploy`).
- **Restart after a reboot:** both compose stacks use `restart: unless-stopped`,
  so they come back automatically.
- **Update the website later:** on the server,
  `cd ~/our-space3 && git pull && cd deploy && docker compose up -d --build`.
- **Update the database later:** paste any new `migration-*.sql` into Studio's
  SQL Editor (like `UPDATE.md` describes).
- **Back up your data (important!):** your database and photos live in Docker
  volumes under `~/supabase/docker`. Periodically copy the `volumes/db` and
  `volumes/storage` folders somewhere safe:
  ```bash
  cd ~/supabase/docker
  sudo tar czf ~/ourspace-backup-$(date +%F).tgz volumes/db volumes/storage
  ```
  Download that file to your computer with `scp`.

## Cost

- Server: **€0** (Oracle Always Free).
- Domain: whatever you paid for it.
- That's it.
