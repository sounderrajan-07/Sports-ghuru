# Sports Ghuru — Team Lead Handover

**Product:** Multi-sport discovery, academy management and live scoring platform (Chennai-first)
**Prepared:** 14 December 2026 · **Status verified against current codebase** (builds + 31-step E2E suite passing; `npm audit` clean)

---

## 1. Snapshot

| Item | Value |
|---|---|
| Monorepo | `apps/web` (React + Vite, :5173), `apps/api` (Express, :5000), `packages/shared` |
| Data | Prisma — SQLite `dev.db` for local dev, PostgreSQL in production · 53 models |
| Backend modules | 20 (auth, academies, academy-os, athletes, trials, subscriptions, tournaments, tournament-os, coaches, coach-os, courses, facilities, camps, events, news, scores, matches/scoring, notifications, officials, admin) |
| Web pages | ~40 routes |
| Verification | `npm run build` (shared → api → web) ✅ · `npm test` — 31/31 ✅ · `npm audit` — 0 vulnerabilities ✅ |

## 2. User roles (11)

`SUPER_ADMIN` · `SPORTS_ADMIN` · `ACADEMY_OWNER` · `ACADEMY_STAFF` · `COACH` · `TOURNAMENT_ORGANISER` · `TEAM_MANAGER` · `SCORER` · `OFFICIAL` · `PARENT` · `ATHLETE`

Role-based access is enforced server-side, plus per-academy staff membership (Owner / Branch Manager / Staff / Coach) for academy-scoped data.

## 3. Feature availability

| Area | What's available | Who |
|---|---|---|
| **Public discovery** | Homepage with live-score ticker, news & events; academy search/filter (sport, locality, age, fee, free trial); academy profiles with coaches, branches, photos; coaches, facilities, camps, tournaments, news, events, officials, courses directories | Everyone |
| **Trials** | Free-trial request → academy pipeline (confirm slot, notes) → enrolment outcome + conversion stats | Public books; academy manages |
| **Auth & sessions** | Register (role-selectable, 8–72 char password policy), login, dedicated admin login, httpOnly cookie sessions, `/auth/me` recovery, logout, failed-login lockout + rate limiting, 1-click demo logins | All roles |
| **Academy Portal** (`/academy-portal`) | 9 tabs: Overview, Trial Enquiries, Students & Batches, Attendance, Fees & Invoices, Training Courses, Brand Profile editor, Subscription & Plans, Conversion Reports; branch/batch/student management | Owner + staff |
| **Academy onboarding** | Multi-step "List your academy" wizard → admin verification (approve / reject-with-reason / request changes / featured toggle) | Owners + Admin |
| **Athletes** | Public profiles & directory with minor/private privacy rules, personal dashboard, career entries, achievements, media moments, goals, verification requests, claim/report flow, QR passport scan (`SG-ATH-####` codes & share slugs), athlete comparison studio, Player DNA / form analytics | Athletes + public (guarded) |
| **Leaderboards** | Athlete leaderboard; sport-wise detailed leaderboards (cricket batting/bowling/fielding/milestones, kabaddi raid/defence, etc.) filterable by format, ball type, region, season; team leaderboard with facets | Public |
| **Live scoring** | Match creation studio, lineups with eligibility checks, toss, ball/event-by-event scoring, undo, corrections with audit trail, scorer/official assignment, dispute reports, verification queue + verified-lock, live stream (SSE), scoreboard pages, event notifications | Scorers, officials, admins |
| **Scoring sports (7)** | Cricket (T10 / T20 / ODI / Test / Custom), Football, Badminton, Basketball, Volleyball, Tennis, Kabaddi — rule profiles enforced server-side per sport | — |
| **Teams** | Team creation studio, roster management (registered-player lookup, phone invites), captain/vice-captain/coach leadership, team dashboards | Authenticated (player lookup restricted to roster-building roles) |
| **Tournaments** | Directory + detail pages, participant/team registration, organiser portal, venues & officials, fixture generation (knockout, league, group, two-leg), auto-standings & round advancement, fixture-to-match launch | Organisers (own events only) + Admin |
| **Coach OS** | Coach profile provisioning, athlete invitations/links, training-plan creation & assignment (accepted-link gated), assessments, bookings | Coaches & linked athletes |
| **Courses** | Course publish/edit (owner-gated), enrolment, progress, attendance, fee-payment recording, certificates | Owners/coaches publish; athletes enrol |
| **Officials** | Registry, match official assignment, dispute reporting & resolution | Officials + Admin |
| **Notifications** | In-app notification centre (mark-read / read-all), triggered by trials, training plans, matches, invitations | Authenticated |
| **Admin Panel** (`/admin`) | Dashboard KPIs, verification queue, academy/user/athlete/coach/tournament management, user suspend + role changes (privilege-escalation guarded), news/events/scores CRUD, athlete claims queue | Super/Sports Admin |
| **Subscriptions & payments** | Plan catalogue, server-side Razorpay order creation, HMAC signature verification + provider re-check, replay protection, invoice history; web checkout loads real Razorpay Checkout | Academy owners |

## 4. Subscription plans (seeded in DB, editable)

| Plan | Price | Locations | Coaches | Priority listing |
|---|---|---|---|---|
| BASIC | ₹999/month | 1 | 3 | No |
| GROWTH | ₹2,499/month | 3 | 8 | Yes |
| PREMIUM | ₹4,999/month | 10 | 25 | Yes |

Monthly/annual billing intervals supported. ⚠️ **To confirm:** Premium UI copy says "unlimited" locations/coaches, but seeded limits are 10 / 25.

## 5. Settings & configuration (`.env`)

| Group | Options (defaults) |
|---|---|
| App / DB | `NODE_ENV`, `PORT` (5000), `FRONTEND_URL`, `CORS_ORIGINS`, `TRUST_PROXY`, `DATABASE_URL` (SQLite locally, PostgreSQL in prod) |
| Auth / security | `JWT_SECRET`, `COOKIE_SECRET` — **mandatory, ≥32 chars, in production; API refuses to boot otherwise** · `JWT_EXPIRES_IN` (1d) · `BCRYPT_ROUNDS` (12) · `JWT_ISSUER` / `JWT_AUDIENCE` |
| Rate limits | `RATE_LIMIT_MAX` (600/min per IP) · `AUTH_RATE_LIMIT_MAX` (10 / 15 min, per IP **and** per account) · `PUBLIC_WRITE_RATE_LIMIT_MAX` (20/hr) |
| Payments | `PAYMENTS_MODE` — `mock` (dev/demo only, refused in production) or `razorpay` (production default) · `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` |
| In-app settings | Theme (light/dark/system) · athlete profile themes & legend avatars · academy brand profile · per-sport rule profiles · match scorer/official access · featured listings · athlete profile visibility |

## 6. Run / ops options

```bash
npm install
npm run prisma:push        # create local schema
npm run prisma:seed        # demo data (academies, coaches, tournaments, plans, users…)
npm run dev                # API :5000 + Web :5173 concurrently
npm run build              # shared → api → web
npm test                   # 31-step E2E suite
```

Optional: SEO prerender script (`apps/web/scripts/prerender.mjs`) and dynamic `/sitemap.xml` on the API.

**Demo accounts (seeded):** `admin@sportsghuru.in / Admin@123` (Super Admin) · `owner@chennaicricket.com / Password@123` (Academy Owner) · `parent@gmail.com / Password@123` (Parent) · `moderator@sportsghuru.in`, `coach.raj@gmail.com`, `tournaments@tamilnadusports.com` — all `Password@123`. ⚠️ Demo credentials only — must not be used in production.

## 7. Not available / needs team-lead decision

1. **File uploads & email are not wired.** Cloudinary/SMTP env keys exist in `.env.example` but have no code behind them — media is stored as URLs, notifications are in-app only (no email/push).
2. **Payments go-live pending.** Razorpay signature verification is implemented, but production needs real keys + `PAYMENTS_MODE=razorpay`. Course-fee and academy-invoice payments are manual records, not gateway-verified.
3. **Single-instance limits.** Rate limits, login lockout and the auth cache are in-memory — correct for one API instance; move to Redis before running multiple replicas.
4. **No CI/CD.** No `.github` workflows. The E2E suite runs against the shared app database, so test matches pollute public data — needs a dedicated test DB.
5. **Docs drift.** `README.md` and `docs/implementation-roadmap.md` lag the implementation (10 documented routes vs ~40 actual).
6. **Repo state.** 9 commits, ~123 uncommitted changes — needs a commit/push decision before broader sharing.

## 8. Security posture (recent hardening)

Fail-closed production secrets · JWT pinned to HS256 with issuer/audience/jti and 1-day expiry · account status/role re-validated from DB on every request (suspensions apply immediately) · strict per-IP + per-account login throttling · Helmet CSP + HSTS · CORS/origin allowlist · 1 MB body cap · ownership checks across coach-os, tournament-os, subscriptions and athlete privacy · payment verification cannot be bypassed with a fabricated order/payment id.

---

*Next steps suggested: (1) confirm Premium plan limits, (2) decide commit/push + CI, (3) provide production Razorpay keys and hosting secrets, (4) decide on Cloudinary/email scope.*
