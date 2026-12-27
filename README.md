# Our Space 🤍 (v5)

A private, login-gated web app for two people (Kinga & Dávid) to share their
everyday life together. Nothing is visible until you sign in, and only two
accounts can ever exist.

## What's inside

- **Home** — a warm dashboard: greeting, days-together counter, a shared
  “note of the day”, and at-a-glance widgets for every section.
- **Calendar** — a shared month calendar; assign events to Kinga, Dávid or Both,
  colour-coded, with a per-person filter, **multi-day date ranges**, and an
  upcoming list.
- **Shopping list** — add & **edit** items, sort them into **your own categories**
  and **custom units** (add / rename / delete via **Manage**), tick them off.
- **Cookbook** — every meal you've cooked together, with photo uploads,
  a star rating, the date, and the recipe / notes.
- **Notes** — a shared notepad for the little things; pin and edit them.
- **Gallery** — shared photo albums you can collapse/expand, with a lightbox
  viewer, titles + descriptions, and unlimited photos per album.
- **Goals & savings** — log goals, plans, ideas and date ideas, and track
  savings goals with progress bars.
- **Photo cropping** (circle for avatars, 4:3 for meals), **dark mode**,
  **profile pictures**, and an **“Are you sure?” confirmation on every delete**.

Everything syncs **live** between your devices in real time.

## 👉 Deploying

- **[ORACLE.md](./ORACLE.md)** — run everything yourself (site + database +
  photos) on a **free Oracle Cloud** server with `kdspace.hu`, including the
  move from Hetzner with all data. *(Hungarian.)*
- **[UPDATE.md](./UPDATE.md)** — what changed in the latest version.
- **[SETUP.md](./SETUP.md)** — the original from-scratch install guide
  (Supabase Cloud + Vercel).

## Tech

- **Next.js 16** (App Router) + **React 19** + **TypeScript**
- **Tailwind CSS v4** with a custom neutral, clean-modern design system
- **Supabase** — auth, Postgres database, storage, and realtime
- **react-easy-crop** for image cropping; **date-fns**, **lucide-react** icons

## Project structure

```
src/
  app/
    login/            Login screen (the gate)
    (app)/            Everything behind auth
      page.tsx        Home dashboard
      calendar/  shopping/  meals/  notes/  gallery/  goals/
  components/         Shell, modals, lightbox, cropper, confirm, theme, UI
  hooks/              Session, theme, realtime table sync, couple settings
  lib/                Supabase clients, types, formatting, crop, constants
  proxy.ts            Auth gate (Next.js 16 "proxy" = middleware)
supabase/schema.sql       Full one-click setup (fresh install)
supabase/migration-v3.sql Add v3 features to an existing v2 database
Dockerfile, deploy/       Self-hosting + backup/restore scripts (see ORACLE.md)
```

## Local development

Create `.env.local` from `.env.local.example`, fill in your Supabase URL and
anon key, then:

```bash
npm install
npm run dev
```
