# Sports Ghuru - Architecture & Technical Specification

## 1. Architectural Style: Modular Monolith
To deliver rapid development speed, strict type safety, zero deployment friction, and unified authentication across all portals, Sports Ghuru is architected as a **Modular Monolith** organized within a monorepo workspace.

```
                              ┌─────────────────────────────────────────┐
                              │            Client Layer                 │
                              │   (React + Vite + TS + Tailwind CSS)    │
                              │                                         │
                              │  ┌──────────┐ ┌──────────┐ ┌──────────┐ │
                              │  │  Public  │ │ Academy  │ │  Admin   │ │
                              │  │ Website  │ │  Portal  │ │  Portal  │ │
                              │  └────┬─────┘ └────┬─────┘ └────┬─────┘ │
                              └───────┼────────────┼────────────┼───────┘
                                      │            │            │
                                      ▼            ▼            ▼
                         REST API Requests (JSON / Cookies / Bearer)
                                      │            │            │
                              ┌───────┴────────────┴────────────┴───────┐
                              │            Backend API Layer            │
                              │     (Node.js + Express + TypeScript)    │
                              │                                         │
                              │  ┌────────────────────────────────────┐ │
                              │  │  Security, Auth & RBAC Middleware  │ │
                              │  └─────────────────┬──────────────────┘ │
                              │                    │                    │
                              │  ┌─────────────────┴──────────────────┐ │
                              │  │  Domain Modules:                   │ │
                              │  │  • Auth & Users     • Academies    │ │
                              │  │  • Trials Pipeline  • Subscriptions│ │
                              │  │  • Tournaments      • Facilities   │ │
                              │  │  • Coaches          • Analytics    │ │
                              │  └─────────────────┬──────────────────┘ │
                              └────────────────────┼────────────────────┘
                                                   │
                                                   ▼
                              ┌─────────────────────────────────────────┐
                              │            Data Layer (ORM)             │
                              │       Prisma ORM (PostgreSQL/SQLite)    │
                              └─────────────────────────────────────────┘
```

---

## 2. Directory Layout & Monorepo Organization
```
sports-ghuru/
├── apps/
│   ├── web/                     # React + Vite frontend SPA
│   │   ├── src/
│   │   │   ├── assets/          # Icons, logos, branding assets
│   │   │   ├── components/      # UI primitives & design system
│   │   │   ├── features/        # Modular domain screens (auth, academies, trials, admin, etc.)
│   │   │   ├── hooks/           # Reusable React hooks
│   │   │   ├── lib/             # Axios client, utils, formatters
│   │   │   ├── routes/          # Protected & public route definitions
│   │   │   └── types/           # Frontend state interfaces
│   │   ├── package.json
│   │   └── vite.config.ts
│   │
│   └── api/                     # Node.js + Express + TypeScript backend
│       ├── src/
│       │   ├── config/          # Environment variables & constants
│       │   ├── middleware/      # Auth, RBAC, error handler, rate limit
│       │   ├── modules/         # Controller & Service domain modules
│       │   │   ├── auth/
│       │   │   ├── academies/
│       │   │   ├── trials/
│       │   │   ├── subscriptions/
│       │   │   ├── tournaments/
│       │   │   ├── coaches/
│       │   │   ├── facilities/
│       │   │   └── admin/
│       │   ├── utils/           # Password hashing, tokens, logger
│       │   ├── app.ts           # Express application setup
│       │   └── server.ts        # Server entry point
│       ├── package.json
│       └── tsconfig.json
│
├── packages/
│   └── shared/                  # Common TypeScript types, Zod schemas, constants
│       ├── schemas/
│       ├── types/
│       └── constants/
│
├── prisma/                      # Database schema, migrations, seed script
│   ├── schema.prisma
│   └── seed.ts
│
└── docs/                        # Architecture, SRS, APIs, security specs
```

---

## 3. Technology Choices & Justification
| Layer | Choice | Justification |
| :--- | :--- | :--- |
| **Frontend Framework** | React 18 + Vite | Blazing fast build tooling, robust developer ecosystem, optimal bundle size. |
| **Language** | TypeScript | End-to-end type safety between shared schemas, backend controllers, and UI. |
| **Styling** | Tailwind CSS | Rapid design iterations, consistent design tokens, zero runtime overhead. |
| **Icons** | Lucide React | High-performance, clean, tree-shakeable SVG icons for sports & UI actions. |
| **Data Fetching / State** | React Query / Axios | Unified request interceptors, automatic JWT injection, error resilience. |
| **Backend Framework** | Node.js + Express | Mature, battle-tested modular routing, broad community support, lightweight. |
| **Database ORM** | Prisma ORM | Declarative schema, automated migrations, type-safe queries, relational joins. |
| **Database Engine** | PostgreSQL / SQLite | Relational integrity for connected accounts, transactions, and trial audits. |
| **Form Validation** | Zod + React Hook Form | Schema-driven validation on both client inputs and server endpoints. |
| **Payment Integration**| Razorpay (Test Mode)| De-facto standard for Indian domestic payments (UPI, cards, NetBanking). |

---

## 4. Design Direction & Color Palette
- **Primary Foundation**: Deep Navy (`#0A1128` / `#0F172A`) & Charcoal Slate (`#1E293B`)
- **Energetic Accents**: Electric Cyan / Cobalt (`#2563EB` / `#0284C7`) & Energetic Sports Green (`#10B981` / `#059669`)
- **Neutral Canvas**: Crisp Off-White (`#F8FAFC`), Pure White (`#FFFFFF`), Border Slate (`#E2E8F0`)
- **Typography**: Inter / Outfit sans-serif typeface pairing for high sports-tech impact and clarity.

