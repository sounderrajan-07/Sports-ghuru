# Sports Ghuru - Implementation Roadmap & Milestones

This roadmap executes the exact phased implementation planned in the Sports Ghuru Implementation Guide.

## Phase Breakdown

### Phase 1: Requirements & Architecture (Completed)
- [x] Complete Software Requirements Specification (`docs/requirements.md`)
- [x] Technical Architecture & Monorepo Topology (`docs/architecture.md`)
- [x] Relational Database Schema & Mermaid ERD (`docs/database-design.md`)
- [x] RESTful API Contracts (`docs/api-documentation.md`)
- [x] Role-Based Access Control Matrix (`docs/permissions.md`)

### Phase 2: Project Setup & Design System Foundation
- [ ] Initialize monorepo workspace (`apps/web`, `apps/api`, `packages/shared`, `prisma`)
- [ ] Configure TypeScript configs, Vite build, Tailwind CSS, Lucide React
- [ ] Setup Express API server with CORS, Helmet, JSON parser, cookie parser
- [ ] Configure Prisma ORM with comprehensive data models
- [ ] Build reusable UI Component Library (Buttons, Badges, Inputs, Cards, Dialogs, Tables, Tabs)
- [ ] Implement responsive layout foundation with Sports Ghuru branding

### Phase 3: Authentication & Role-Based Access Control
- [ ] Password hashing with bcrypt, JWT token signing, HTTP-only cookie support
- [ ] User registration with role selection (Parent/Athlete, Academy Owner, Coach, Organiser)
- [ ] User login, logout, `/auth/me` session recovery
- [ ] Route guarding (Public, Protected, Role-restricted) on frontend and backend
- [ ] Cross-tenant ownership verification middleware

### Phase 4: Academy Onboarding & Verification Engine
- [ ] Multi-step Academy registration form (Basic info, Sports, Locations, Batches, Coaches, Fees, Photos)
- [ ] Progressive draft saving (`DRAFT` status)
- [ ] Submission workflow (`SUBMITTED` -> `UNDER_REVIEW`)
- [ ] Admin verification queue (Approve, Reject with mandatory reason, Request Changes)
- [ ] Verification status banner and edit locks for unapproved listings

### Phase 5: Public Sports Ghuru Website & Discovery Engine
- [ ] High-impact sports-tech Homepage (Hero, Sport categories, Featured academies, How it works, CTA)
- [ ] Interactive Academy Directory with multi-criteria search:
  - Sport filter (Cricket, Football, Badminton, Tennis, Swimming, etc.)
  - Chennai locality filter (Anna Nagar, Velachery, Adyar, T. Nagar, etc.)
  - Age groups, fees, and trial availability
- [ ] Rich Academy Detail page with branch locations, coach credentials, photo gallery, fee tables, and instant trial CTA
- [ ] Sports Category explorer page

### Phase 6: Free Trial Booking Engine
- [ ] Modal & dedicated page trial request form with guardian authorization
- [ ] Automated trial lifecycle transition system
- [ ] Guardian status view and confirmation tracking
- [ ] Academy trial inbox with status updates (`CONFIRMED`, `RESCHEDULED`, `COMPLETED`, `CANCELLED`, `NO_SHOW`)
- [ ] Attendance recording & basic enrolment conversion tracker (`ENROLLED`, `NOT_ENROLLED`)

### Phase 7: Academy Management Dashboard
- [ ] Real-time KPI summary (Total leads, Pending trials, Completed trials, Enrolment rate)
- [ ] Comprehensive Trial Enquiry Management table with search and filtering
- [ ] Academy Profile Editor (manage branches, coaches, sports, and timings)
- [ ] Basic Enrolment outcome tracker
- [ ] Performance and conversion reports with interactive charts (Recharts)

### Phase 8: Subscriptions & Payment Integration
- [ ] Configurable subscription tiers (Basic ₹999, Growth ₹2,499, Premium ₹4,999)
- [ ] Razorpay checkout simulation and order creation API
- [ ] Payment verification & webhook handler
- [ ] Academy subscription management UI with active plan badge, expiry, and invoices
- [ ] Admin plan configuration & revenue metrics

### Phase 9: Additional Marketplace Directories
- [ ] Certified Coach Directory & profiles
- [ ] Sports Grounds & Facility Finder (turfs, courts, nets)
- [ ] Sports Camps listing & registration
- [ ] Tournament Directory & team/player registration workflow

### Phase 10: Admin Panel, Moderation, CMS & Analytics
- [ ] Master Admin Dashboard with platform-wide KPIs
- [ ] Academy moderation and verification console
- [ ] User management with role & suspension controls
- [ ] Sports category and homepage banner CMS
- [ ] Comprehensive Audit Log viewer & financial revenue summaries

### Phase 11: Demo Data Seeding, Quality Assurance & Security
- [ ] Realistic Chennai sports data seed script (12 sports, 15 academies, 20 coaches, 10 facilities, 30 trials, 8 camps, 10 tournaments)
- [ ] Role test accounts with documented credentials
- [ ] End-to-end integration verification across all user journeys
- [ ] Full build and typecheck verification for production readiness

