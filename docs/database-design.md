# Sports Ghuru - Database Entity Relationship & Schema Design

## 1. Relational Entity Overview
The Sports Ghuru database models complex marketplace relationships:
- One `User` can own or staff multiple business entities (Academies, Facilities, Tournaments).
- An `Academy` can have multiple branches (`AcademyLocation`), multiple certified `Coaches`, multiple `SportsOffered`, and multiple `Batches`.
- A `TrialRequest` connects a Guardian/User to an Academy for a specific sport, transitioning through audited lifecycle states.
- Financial records track `SubscriptionPlan`, active `AcademySubscription`, and `PaymentTransaction` with Razorpay transaction IDs.
- Dedicated entities represent `CoachProfile`, `SportsFacility`, `Camp`, and `Tournament` with `TournamentRegistration`.

---

## 2. Entity Relationship Diagram (Mermaid)
```mermaid
erDiagram
    User ||--o{ Academy : "owns"
    User ||--o{ TrialRequest : "submits"
    User ||--o{ TournamentRegistration : "registers"
    User ||--o{ AuditLog : "triggers"
    User ||--o{ CoachProfile : "creates"
    
    Academy ||--o{ AcademyLocation : "has branches"
    Academy ||--o{ AcademyCoach : "employs"
    Academy ||--o{ AcademySport : "offers"
    Academy ||--o{ TrialRequest : "receives"
    Academy ||--o{ StudentEnrolment : "enrols"
    Academy ||--o{ AcademySubscription : "holds"
    
    SubscriptionPlan ||--o{ AcademySubscription : "defines terms"
    AcademySubscription ||--o{ PaymentTransaction : "bills"
    
    Tournament ||--o{ TournamentRegistration : "enrols participants"
    Tournament ||--o{ TournamentCategory : "contains"
    
    TrialRequest ||--o{ TrialAudit : "tracks state history"
    TrialRequest ||--o| StudentEnrolment : "converts into"
```

---

## 3. Core Data Entities & Fields

### `User`
- `id`: UUID (Primary Key)
- `email`: String (Unique)
- `passwordHash`: String
- `fullName`: String
- `phone`: String (Unique / Indexed)
- `role`: Enum (`SUPER_ADMIN`, `SPORTS_ADMIN`, `ACADEMY_OWNER`, `ACADEMY_STAFF`, `COACH`, `TOURNAMENT_ORGANISER`, `PARENT`, `ATHLETE`)
- `status`: Enum (`ACTIVE`, `SUSPENDED`, `PENDING_VERIFICATION`)
- `createdAt`, `updatedAt`: DateTime

### `Academy`
- `id`: UUID (Primary Key)
- `ownerId`: UUID (Foreign Key -> User)
- `name`: String
- `slug`: String (Unique)
- `tagline`: String
- `description`: Text
- `logoUrl`: String
- `coverImageUrl`: String
- `primaryPhone`, `primaryEmail`, `website`: String
- `verificationStatus`: Enum (`DRAFT`, `SUBMITTED`, `UNDER_REVIEW`, `CHANGES_REQUIRED`, `APPROVED`, `REJECTED`, `SUSPENDED`)
- `rejectionReason`: Text
- `verifiedAt`: DateTime
- `isFeatured`: Boolean
- `rating`: Float
- `reviewCount`: Int

### `AcademyLocation`
- `id`: UUID (Primary Key)
- `academyId`: UUID (Foreign Key -> Academy)
- `branchName`: String
- `addressLine1`: String
- `city`: String (Default: "Chennai")
- `locality`: String (e.g., "Anna Nagar", "Velachery", "Adyar")
- `pinCode`: String
- `latitude`, `longitude`: Float

### `TrialRequest`
- `id`: UUID (Primary Key)
- `academyId`: UUID (Foreign Key -> Academy)
- `userId`: UUID (Nullable for guest guardian submissions)
- `guardianName`: String
- `guardianPhone`: String
- `guardianEmail`: String
- `participantName`: String
- `participantAge`: Int
- `sport`: String
- `preferredDate`: DateTime
- `preferredTimeSlot`: String
- `status`: Enum (`PENDING`, `CONTACTED`, `CONFIRMED`, `RESCHEDULED`, `COMPLETED`, `CANCELLED`, `NO_SHOW`, `ENROLLED`, `NOT_ENROLLED`)
- `internalNotes`: Text
- `cancellationReason`: Text
- `createdAt`, `updatedAt`: DateTime

### `SubscriptionPlan`
- `id`: UUID (Primary Key)
- `name`: String (`BASIC`, `GROWTH`, `PREMIUM`)
- `priceInr`: Int (e.g. 999, 2499, 4999)
- `billingInterval`: String ("MONTHLY", "ANNUAL")
- `features`: JSON / Text array
- `maxBranches`: Int
- `maxCoaches`: Int
- `hasPriorityListing`: Boolean
- `isActive`: Boolean

### `PaymentTransaction`
- `id`: UUID (Primary Key)
- `academyId`: UUID (Foreign Key -> Academy)
- `subscriptionId`: UUID (Foreign Key -> AcademySubscription)
- `razorpayOrderId`: String (Unique)
- `razorpayPaymentId`: String (Unique)
- `amountInr`: Int
- `status`: Enum (`CREATED`, `SUCCESS`, `FAILED`, `REFUNDED`)
- `paymentMethod`: String (UPI, CARD, NETBANKING)
- `createdAt`: DateTime

### `Tournament` & `TournamentRegistration`
- Supports tournament title, sport, venue, city, start/end dates, eligibility categories, registration fee, capacity limits, rules, and entry registrations.

