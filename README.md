# LabControl 🧪

> Multi-tenant SaaS for managing chemical reagents, lab equipment, and student requests in school chemistry labs.

Built from real research — originated at a national academic conference (RedColsi 2024) and developed into a production-ready platform.

---

## What it does

LabControl gives school chemistry labs a complete management system:

- **Inventory** — Track reagents, equipment, glassware, and consumables with real-time stock levels and expiry alerts
- **Requests** — Students and teachers submit material requests; lab managers approve, reject, or dispatch with full traceability
- **Kardex** — Complete movement log for every item (entries, exits, adjustments, transfers)
- **Notifications** — Automatic alerts for low stock, upcoming expirations, and pending requests
- **Reports** — Export inventory reports and request history to PDF and Excel
- **Multi-tenant** — Each school runs on its own isolated instance under one deployment

---

## Tech Stack

![Next.js](https://img.shields.io/badge/Next.js_14-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)

| Layer | Choice |
|-------|--------|
| Framework | Next.js 14 (App Router) |
| Auth & DB | Supabase (PostgreSQL + Auth) |
| UI | Tailwind CSS + shadcn/ui |
| PDF generation | jsPDF + jsPDF-AutoTable |
| Excel import | SheetJS (xlsx) |
| Deployment | Vercel |

---

## Architecture

### Multi-tenant model

Each school (tenant) is isolated in the database via a `tenant_id` column on every table. Row-level security (RLS) is enforced at the Supabase layer — a user from School A can never access School B's data.

### Role-based access

| Role | Permissions |
|------|-------------|
| `encargado` (Lab Manager) | Full access: inventory, kardex, requests, settings |
| `auxiliar` (Assistant) | Inventory and requests, no settings |
| `profesor` (Teacher) | Submit requests only, read-only dashboard |

### Subscription states

Tenants move through trial → active → suspended states managed by middleware on every request. Expired tenants are redirected to a locked screen without losing their data.

```
trial (configurable days)
  └─► active (paid subscription)
        └─► suspended (expired, no access but data retained)
```

---

## Key Features

- **Chemical details** — CAS number, formula, concentration, purity, physical state per reagent
- **Expiry tracking** — Visual alerts when chemicals are near or past expiration
- **AI-powered guides** — Auto-generates safety and procedure guides for lab practices (Claude API)
- **Item images** — Upload and display photos of equipment and reagents
- **Bulk import** — Upload Excel files to populate inventory in bulk
- **Idle timeout** — Auto-logout after inactivity for shared lab computers
- **Admin panel** — Manage all schools, create tenants, renew or suspend subscriptions

---

## Setup

### Requirements
- Node.js 18+
- A [Supabase](https://supabase.com) project (free tier works)

### 1. Clone and install

```bash
git clone https://github.com/JDiego978/LabControl.git
cd LabControl
npm install
```

### 2. Configure environment

Create `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key    # server-side only, never exposed to browser
ANTHROPIC_API_KEY=sk-ant-...                        # optional, for AI practice guides
```

### 3. Set up the database

Run `supabase/schema.sql` in your Supabase SQL editor to create all tables, RLS policies, and triggers.

### 4. Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## Background

This project originated from research presented at **RedColsi 2024**, a national academic conference in Colombia. The research identified a gap in lab management software accessible to Colombian schools — most labs relied on paper records or generic spreadsheets with no expiry tracking, no request workflow, and no audit trail.

LabControl was built to solve that problem as a real product, not just an academic exercise.

---

## Author

**Juan Diego Valverde** · [LinkedIn](https://linkedin.com/in/juandiego-valverde) · [GitHub](https://github.com/JDiego978)
