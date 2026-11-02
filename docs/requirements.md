# Sports Ghuru - Software Requirements Specification (SRS)

## 1. Executive Summary & Vision
**Sports Ghuru** is a next-generation sports discovery, academy management, and tournament marketplace tailored for the Indian sports ecosystem, initially launching in **Chennai, Tamil Nadu**.

**Tagline**: *Discover Your Game. Build Your Future.*

The platform bridges the gap between parents/athletes seeking structured athletic training and sports providers (academies, certified coaches, grounds/turfs, camp directors, and tournament organizers).

---

## 2. Target User Personas
1. **Parents & Young Athletes (Grassroots & Competitive)**:
   - Need reliable discovery of local sports academies with verified credentials, fee schedules, coaching qualifications, and safety standards.
   - Primary action: Request and book verified **Free Trial Sessions** without friction or payment commitments upfront.
2. **Sports Academy Owners & Directors**:
   - Need digital visibility, student lead management, trial conversion tracking, and subscription-based listing promotions.
   - Core workflow: Process incoming trial leads, confirm trial dates, log attendance, track student enrolments, manage coaches and branches.
3. **Independent Coaches**:
   - Showcase verified qualifications (NIS, AFC, BCCI, BWF, etc.), associated academies, training slots, and private coaching availability.
4. **Sports Ground & Facility Operators**:
   - List turfs, badminton courts, cricket nets, football grounds, and multi-sport complexes with amenities and booking enquiry channels.
5. **Tournament & Camp Organizers**:
   - Publish upcoming youth tournaments, age-category leagues, and holiday camps; manage digital team/individual registrations.
6. **Sports Ghuru Administrators (Super Admin, Sports Admin, Finance Staff, Moderator)**:
   - Verify academy claims, inspect venue/coach credentials, moderate listings, configure subscription plans, audit transactions, and analyze city-wide sports participation.

---

## 3. Core Business Workflow
```
Academy Registration 
  └──> Admin Verification & Compliance Audit
         └──> Academy Profile Published to Marketplace
                └──> Parent/Athlete Discovers Academy & Filters by Locality/Sport
                       └──> Free Trial Request Submitted
                              └──> Academy Reviews, Contacts Guardian & Confirms Date
                                     └──> Trial Attendance Logged
                                            └──> Enrolment Outcome Tracked (Enrolled vs Not Enrolled)
                                                   └──> Academy Metrics, Conversion & Revenue Reporting
```

---

## 4. Scope Breakdown: MVP vs Release 2 vs Release 3

### MVP (Phase 1 – Current Scope)
- **Public Discovery**: Homepage, Sports Category Explorer (12+ core sports), Filtered Academy Search (by Sport, Chennai Locality, Age, Fee, Trial), Detailed Academy Profiles with verified badges.
- **Trial Booking Engine**: Customer trial request form, guardian consent, automated lifecycle states (`PENDING`, `CONTACTED`, `CONFIRMED`, `RESCHEDULED`, `COMPLETED`, `ENROLLED`, `NOT_ENROLLED`, `CANCELLED`, `NO_SHOW`).
- **Academy Portal**: Multi-step onboarding with draft saving, branch location manager, coach roster, batch & schedule manager, trial enquiry pipeline, basic student enrolment logger, subscription plan view.
- **Admin Portal**: Verification queue (Approve, Reject with mandatory reason, Request Changes), User & Academy directory, Category CMS, Subscription plan management, Revenue & Enquiry analytics, System Audit Logs.
- **Subscription Tier System**: Configurable plans (Basic ₹999/mo, Growth ₹2,499/mo, Premium ₹4,999/mo) with simulated/test-mode Razorpay checkout and backend order verification.
- **Safety & Child Protection**: Strict masking of minor contact details, guardian authorization on all trial requests, zero public exposure of minor profiles.
- **Expansion Stubs & Directories**: Dedicated directories for Certified Coaches, Sports Facilities, Sports Camps, and Youth Tournaments with public enquiry and registration.

### Release 2 (Planned Post-MVP)
- Real-time turf & facility slot booking engine with hourly payment gateways.
- Advanced tournament brackets, live scoring, knockouts, and match fixture generators.
- WhatsApp Business API automated reminders for trial bookings and fee dues.
- Mobile applications (React Native / PWA) for coach attendance on turf.

### Release 3 (Enterprise & AI Vision)
- AI-driven Academy Recommender based on athlete age, skill assessment, and commute radius.
- AI Academy Profile Description & Marketing Copy Assistant.
- Verified Athlete Digital Passports with tournament achievement history.
- Sports equipment marketplace & brand sponsorships.

---

## 5. Non-Functional Requirements
- **Performance**: Initial page load < 1.5 seconds on 4G networks; API response times < 200ms.
- **Security**: HTTPS only, bcrypt password hashing, HTTP-only secure cookies, JWT bearer verification, OWASP Top 10 compliance, CSRF & CORS policies.
- **Availability**: 99.9% uptime design using stateless modular Express backend with PostgreSQL / Prisma.
- **Responsiveness**: Mobile-first UI optimized for Android Chrome, iOS Safari, tablets, and desktop resolutions.
- **Data Integrity**: Relational constraints, cascading rules, and database transactions for all status transitions and payment orders.

