# Sports Ghuru - Roles & Permissions Matrix

## 1. User Roles
1. `SUPER_ADMIN`: Full system authority, administrative access to settings, staff roles, and financial overrides.
2. `SPORTS_ADMIN`: Review and verify academy/coach/tournament listings, moderate reviews, manage categories.
3. `FINANCE_STAFF`: Inspect payment logs, audit Razorpay transactions, trigger refunds.
4. `ACADEMY_OWNER`: Create and manage own academy listing, manage locations, coaches, review trial enquiries, manage subscription.
5. `ACADEMY_STAFF`: Handle day-to-day trial responses, mark attendance, record enrolment outcomes for assigned academy.
6. `COACH`: Update individual coach profile, qualifications, and private session availability.
7. `TOURNAMENT_ORGANISER`: Create tournaments, view team registrations, export participant rosters.
8. `PARENT / ATHLETE`: Browse marketplace, submit trial requests, register for tournaments, view booking history.
9. `PUBLIC_VISITOR`: Unauthenticated search and read access to approved listings only.

---

## 2. Role-Permission Matrix

| Resource / Capability | Public | Parent/Athlete | Academy Owner | Academy Staff | Organiser | Sports Admin | Super Admin |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Browse Approved Academies** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Browse Draft/Pending Academies** | ❌ | ❌ | ✅ (Own Only) | ✅ (Assigned) | ❌ | ✅ | ✅ |
| **Submit Academy Registration** | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ |
| **Edit Academy Profile** | ❌ | ❌ | ✅ (Own Only) | ❌ | ❌ | ❌ | ✅ |
| **Approve/Reject Academy** | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| **Submit Free Trial Request** | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **View Trial Request Details** | ❌ | ✅ (Own Only) | ✅ (Own Only) | ✅ (Assigned) | ❌ | ✅ | ✅ |
| **Update Trial Status** | ❌ | ❌ | ✅ (Own Only) | ✅ (Assigned) | ❌ | ❌ | ✅ |
| **Record Student Enrolment** | ❌ | ❌ | ✅ (Own Only) | ✅ (Assigned) | ❌ | ❌ | ✅ |
| **Purchase Subscription Plan** | ❌ | ❌ | ✅ (Own Only) | ❌ | ❌ | ❌ | ❌ |
| **Configure Plans & Pricing** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| **Create Tournament** | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ |
| **Approve Tournament** | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| **Register for Tournament** | ❌ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **View System Audit Logs** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |

---

## 3. Strict Backend Authorization Invariants
- **Never trust client-side role claims**: Every incoming API request validates the server-signed JWT and checks database ownership.
- **Cross-Academy Isolation**: An academy owner attempting to query `/api/v1/trials/academy/:otherAcademyId` is immediately rejected with `403 Forbidden` and flagged in security audit logs.
- **Child Information Shielding**: Minor athlete phone/email fields are strictly concealed from public API payloads. Only approved academies receive guardian contact details specifically for confirmed trial communications.

