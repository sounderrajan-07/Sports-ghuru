# Sports Ghuru - API Architecture & Endpoint Specifications

## 1. RESTful Conventions
- **Base URL**: `/api/v1`
- **Request/Response Format**: JSON (`application/json`)
- **Authentication**: Bearer JWT in `Authorization` header OR Secure HTTP-Only Cookie (`sports_ghuru_session`)
- **Standard Envelope**:
```json
{
  "success": true,
  "data": { ... },
  "message": "Operation completed successfully",
  "meta": { "total": 100, "page": 1, "limit": 20 }
}
```
- **Standard Error Envelope**:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Invalid input parameters",
    "details": [ { "field": "phone", "issue": "Valid 10-digit Indian mobile required" } ]
  }
}
```

---

## 2. API Endpoints by Domain Module

### Auth & User Module (`/api/v1/auth`)
- `POST /register`: Register user with role (`PARENT`, `ACADEMY_OWNER`, `COACH`, `ORGANISER`).
- `POST /login`: Authenticate credentials, set session cookie, return JWT + profile.
- `POST /logout`: Invalidate session and clear auth cookies.
- `GET /me`: Return authenticated session context and active business IDs.
- `POST /forgot-password`: Dispatch password reset token.
- `POST /reset-password`: Set new password with valid token.

### Academies Public & Discovery (`/api/v1/academies`)
- `GET /`: Search and filter approved academies (query: `sport`, `locality`, `city`, `ageGroup`, `minFee`, `maxFee`, `hasTrial`, `search`, `page`, `limit`).
- `GET /featured`: Retrieve curated featured academies for homepage showcase.
- `GET /:slug`: Fetch full academy public profile with coaches, facilities, schedules, and reviews.

### Academy Portal & Onboarding (`/api/v1/academy-portal`)
- `POST /register`: Start academy registration (creates draft).
- `PUT /:id/draft`: Save progressive multi-step draft.
- `POST /:id/submit`: Submit completed profile for admin verification.
- `GET /my-academy`: Fetch the owner's academy profile and verification state.
- `PUT /:id`: Update profile info, branches, coaches, fee schedules.
- `GET /:id/stats`: Overview KPI stats (total trials, pending, conversion rate).

### Trial Booking Engine (`/api/v1/trials`)
- `POST /request`: Submit a free trial request for an approved academy (public or logged-in parent).
- `GET /my-requests`: Parents view their submitted trial requests and statuses.
- `GET /academy/:academyId`: Academy owners/staff retrieve incoming requests with filters.
- `PATCH /:trialId/status`: Update trial status (`CONFIRMED`, `RESCHEDULED`, `COMPLETED`, `CANCELLED`, `NO_SHOW`).
- `POST /:trialId/enrol`: Log final enrolment outcome (`ENROLLED`, `NOT_ENROLLED`).
- `POST /:trialId/notes`: Append internal academy staff remarks.

### Subscription & Payments (`/api/v1/subscriptions`)
- `GET /plans`: Fetch active public subscription tiers (Basic, Growth, Premium).
- `POST /checkout`: Initiate Razorpay payment order for selected plan.
- `POST /verify`: Verify Razorpay signature and activate subscription.
- `GET /my-subscription`: Academy checks current active plan and expiration.
- `GET /invoices`: View payment history and invoice receipts.

### Tournaments & Events (`/api/v1/tournaments`)
- `GET /`: Browse approved tournaments with sport and date filters.
- `GET /:slug`: View tournament rules, eligibility, venue, and fees.
- `POST /register`: Register player or team for tournament.
- `POST /create`: Organiser submits a tournament for admin approval.
- `GET /organiser/my-events`: Organisers manage their events and registrations.

### Admin Moderation & Operations (`/api/v1/admin`)
- `GET /academies/pending`: Review verification queue.
- `POST /academies/:id/verify`: Approve academy listing.
- `POST /academies/:id/reject`: Reject with mandatory reason.
- `POST /academies/:id/request-changes`: Request specific owner corrections.
- `GET /analytics`: System-wide KPIs (MRR, user growth, trial volume, conversion).
- `GET /audit-logs`: Review platform audit trail.
- `POST /plans`: Admin create/modify subscription packages and pricing.

