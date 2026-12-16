# Activity Tracker

A couples activity tracker PWA — Mahesh and Supritha track their daily habits together, earn points, and see each other's progress in real time.

Live: **https://activity-tracker-delta.vercel.app**

## Features

- **Side-by-side dashboards** — each partner's activities in their own panel (purple / pink)
- **Points per activity** — configurable 1–100 points, not a flat 1-per-task
- **Categories** — Fitness, Learning, Wellness, Other with colour-coded badges
- **Cross-partner toggling** — either partner can check or uncheck the other's activities
- **Streaks and progress bars** — daily completion percentage and consecutive-day streak
- **Date navigation** — review any past day's completions
- **Charts** — SVG grouped bar chart (last 30 days) and category donut chart
- **Progress page** — GitHub-style monthly heatmap calendar + daily breakdown per person
- **Secure partner linking** — invite/accept flow; no one can link to another account without consent
- **PWA** — installable on Android and iPhone; works as a standalone app

## Stack

| Layer | Tech |
|---|---|
| Framework | Next.js 16 (App Router, `'use client'`) |
| Styling | Tailwind CSS v4 + `@tailwindcss/postcss` |
| Database | Supabase (PostgreSQL + Auth) |
| Hosting | Vercel (auto-deploy on push to `main`) |
| Icons | Lucide React |
| Date utils | date-fns |

## Local development

```bash
npm install
cp .env.local.example .env.local   # fill in your Supabase URL and anon key
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment variables

```
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key>
```

Both are set in Vercel project settings and in `.env.local` for local dev.

## Database setup

Run each migration **in order** in the Supabase SQL Editor. Each file is safe to re-run (idempotent).

| File | What it adds |
|---|---|
| `supabase-schema.sql` | `activities` and `completions` tables with basic RLS |
| `supabase-schema-v2.sql` | `profiles` table, partner_id FK, auto-create trigger, partner read policies |
| `supabase-schema-v3.sql` | `points` and `category` columns, partner write policies for completions |
| `supabase-schema-v4.sql` | Role `GRANT`s, `partner_invites` table, `accept_partner_invite()` / `unlink_partner()` RPCs |
| `supabase-schema-v5.sql` | **Run this one if starting fresh** — fixes recursive RLS via `internal.get_partner_id()` helper, blocks direct `partner_id` writes, tightens column-level grants |

If setting up a new Supabase project, you can run only `supabase-schema-v5.sql` — it includes all prior additions.

## Security model

- RLS is enabled on all tables; no service-role key is used in the frontend
- `partner_id` on `profiles` is write-protected at two levels: column-level `REVOKE` and an RLS `WITH CHECK` guard — only the `accept_partner_invite()` and `unlink_partner()` SECURITY DEFINER functions can modify it
- Partner linking requires mutual consent: user A sends an invite, user B must explicitly accept
- The `internal.get_partner_id()` helper lives in a private schema (`REVOKE`d from client roles) to prevent recursion in RLS policies

## Partner linking flow

1. Both people sign up and set their display name in **Settings**
2. One person copies their **User ID** from Settings and shares it (message, airdrop, etc.)
3. The other pastes it and clicks **Send partner request**
4. The first person opens Settings — a request card appears with **Accept / Decline**
5. After accepting, both dashboards show each other's activities immediately

## Project structure

```
src/
  app/
    dashboard/    # main activity view, charts, date nav
    activities/   # add/edit/delete your own activities
    progress/     # monthly heatmap + daily breakdown
    settings/     # display name, User ID, partner invite flow
    login/        # auth page
    layout.tsx
    globals.css
  components/
    AuthProvider.tsx   # Supabase session + profile context
    Sidebar.tsx        # desktop sidebar + mobile bottom tab bar
  lib/
    supabase.ts        # client + shared types
    utils.ts           # date helpers, activity scheduling logic
public/
  manifest.json
  icon-192.png
  icon-512.png
```
