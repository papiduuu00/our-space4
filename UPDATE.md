# Our Space — v5 changes 🤍

## What changed in v5

- **New look** — a calm, neutral, monochrome design: soft grey background,
  white rounded cards, black accent pills, and the clean Inter typeface
  throughout. Dark mode got the same treatment (deep graphite).
- **New navigation** — on laptops, desktops and tablets the sections sit in a
  pill-shaped tab bar at the top; on phones there's a floating bottom bar with
  a "More" sheet (Notes, Gallery, Goals, dark mode, settings, sign out).
- **Home dashboard** — three columns on wide screens, two on tablets, one on
  phones.
- **Self-hosting on Oracle Cloud (free)** — new `ORACLE.md` guide, plus
  `deploy/setup-server.sh`, `deploy/backup.sh` and `deploy/restore.sh` to move
  everything from Hetzner with all data and photos, and to take daily backups.
  Caddy now talks to Supabase over Docker's internal network (works with
  Oracle's firewall), with compression and security headers.

## Deploying

**No database changes are needed** — nothing to run in Supabase.
Follow [ORACLE.md](./ORACLE.md) to move to the free server. Updating later:

```bash
cd ~/our-space && git pull && cd deploy && docker compose up -d --build
```
