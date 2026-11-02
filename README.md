# Sports Ghuru 🏆

> **Discover Your Game. Build Your Future.**  
> Next-generation sports discovery, academy management, and youth tournament platform for India, starting with Chennai.

---

## 🌟 Overview & Capabilities

Sports Ghuru is an end-to-end sports marketplace and management platform connecting:
- **Parents & Athletes**: Discover top-rated verified sports academies, certified NIS/BWF/BCCI coaches, sports grounds/turfs, holiday camps, and book **100% Free Trial Sessions** without payment friction.
- **Academy Owners & Directors**: Multi-step onboarding, branch ground management, coach rosters, trial enquiry management, and student enrolment conversion tracking.
- **Tournament & Camp Organizers**: Publish youth sports tournaments and holiday camps, manage player/team registrations, and schedule events.
- **Administrators**: Review and verify academies and listings, moderate users, configure subscription pricing, inspect payments, and review platform-wide analytics.

---

## 🧱 Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Monorepo** | npm Workspaces (`apps/web`, `apps/api`, `packages/shared`, `prisma`, `docs`) |
| **Frontend** | React 18, Vite, TypeScript, Tailwind CSS, Lucide React, Recharts |
| **Backend** | Node.js, Express, TypeScript, Zod, Helmet, Cookie-Parser |
| **Database & ORM** | Prisma ORM with SQLite (`dev.db` for zero-friction local development) & PostgreSQL production support |
| **Auth & Security** | JWT tokens, HTTP-Only secure cookies, bcrypt password hashing, RBAC |
| **Payments** | Razorpay (Simulated Test Order & Signature Activation) |

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- Node.js v18+ (tested on v24.x)
- npm v10+

### 2. Installation
```bash
# Install all dependencies across monorepo workspaces
npm install
```

### 3. Database Setup & Seeding
```bash
# Push schema to SQLite database (dev.db)
npm run prisma:push

# Seed with 15 Chennai academies, 30 trial requests, 10 tournaments, turfs, and coaches
npm run prisma:seed
```

### 4. Running the Development Servers
```bash
# Run both API (port 5000) and Web (port 5173) concurrently:
npm run dev

# Or run individually:
npm run --workspace=@sports-ghuru/api dev
npm run --workspace=@sports-ghuru/web dev
```
Open **[http://localhost:5173](http://localhost:5173)** in your browser!

### 5. Running the E2E Integration Test Suite
```bash
npm run test
```

---

## 👥 Demo Login Accounts

Pre-seeded accounts with password `Password@123` (or `Admin@123` for Super Admin):

| Role | Email | Password | Access / Portal |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `admin@sportsghuru.in` | `Admin@123` | `/admin` (Master Console, Verification Queue) |
| **Sports Moderator** | `moderator@sportsghuru.in` | `Password@123` | `/admin` (Listing Moderation) |
| **Academy Owner** | `owner@chennaicricket.com` | `Password@123` | `/academy-portal` (Ashwin Kumar - Chennai Super Cricket) |
| **Academy Owner 2**| `owner@marinafc.com` | `Password@123` | `/academy-portal` (Marina Waves Football Club) |
| **Parent / Athlete**| `parent@gmail.com` | `Password@123` | `/` (Booking, Trial Tracking) |
| **Sports Coach** | `coach.raj@gmail.com` | `Password@123` | `/coaches` (Coach Profile) |
| **Tournament Organiser**| `tournaments@tamilnadusports.com` | `Password@123` | `/tournaments` (Events Management) |

*Tip: You can also use the 1-click demo buttons on the `/login` page.*

---

## 🗺️ Key Application Routes

- `/` – Public Homepage with Chennai sports search, popular disciplines, and featured programs
- `/academies` – Multi-criteria academy search (sport, locality, age, fees, free trial)
- `/academies/:slug` – Rich academy profile with coaching roster, branch turfs, and Trial Booking Modal
- `/coaches` – Certified independent coaches directory
- `/facilities` – Sports turfs, badminton courts, and cricket nets
- `/camps` – Youth holiday sports camps
- `/tournaments` – Youth tournament directory & team registration
- `/list-your-academy` – Multi-step academy onboarding wizard for owners
- `/academy-portal` – Provider operations: trial enquiries pipeline, status manager, enrolment logger, subscriptions, and conversion reports
- `/admin` – Platform console: compliance verification queue, user management, and KPIs

---

## 📁 Repository Structure

```
SPORTS GHURU/
├── apps/
│   ├── web/                     # React + Vite + Tailwind CSS frontend
│   │   ├── src/
│   │   │   ├── components/      # Navbar, Footer, Badge, Modal
│   │   │   ├── features/        # Home, Academies, Trials, Portal, Admin, Auth
│   │   │   ├── context/         # AuthContext
│   │   │   └── lib/             # Axios client
│   │   └── package.json
│   │
│   └── api/                     # Node.js + Express + TypeScript backend
│       ├── prisma/              # schema.prisma & seed.ts
│       ├── src/
│       │   ├── middleware/      # Auth, RBAC, Error Handler
│       │   ├── modules/         # Auth, Academies, Trials, Subscriptions, Admin, etc.
│       │   ├── utils/           # Prisma client, JWT, Logger
│       │   ├── app.ts           # Express application setup
│       │   └── server.ts        # Server entry point
│       ├── test-e2e.ts          # E2E automated test suite
│       └── package.json
│
├── packages/
│   └── shared/                  # Common TypeScript types, Zod schemas, constants
│
├── docs/                        # Architecture & specifications
│   ├── requirements.md
│   ├── architecture.md
│   ├── database-design.md
│   ├── api-documentation.md
│   ├── permissions.md
│   └── implementation-roadmap.md
│
├── .env.example
├── PROJECT_RULES.md
└── package.json
```

