# Sports Ghuru — Product Strategy Roadmap: Verified Stats & Beyond

Tagline: **"Stats parents, coaches and scouts can trust."**

Our edge is not another scorebook. It is a **trust layer** over grassroots sport:
every scorecard knows who recorded it, who verified it, and what happened to the
player and academy afterwards. Growth loop: verified scoring → trusted profiles →
parents/coaches/scouts return → academies & tournaments pay for reach and proof.

**Monetisation principle (applies to everything below): a player's own scorecard,
points table, basic profile and pathway report stay free forever.** Academies,
tournaments, sponsors, streaming/highlights tooling and advanced coach/scout
reports pay. Never paywall the athlete.

---

## Pillar 1 — Verified Stats ✅ Implemented (Phase 1)

Canonical trust levels, computed deterministically from match records
(officials assigned, scorer independence, verification state, tournament/academy
link) — never self-claimed:

| Level | Meaning | Badge |
|---|---|---|
| `TOURNAMENT_VERIFIED` | Verified tournament fixture result | 🏆 gold (Trophy) |
| `ACADEMY_VERIFIED` | Verified academy-run match | 🛡 emerald (ShieldCheck) |
| `OFFICIAL_SCORED` | Official-verified or independently scored | ✓ sky (BadgeCheck) |
| `SELF_SCORED` | Participants recorded it, unverified | ⚑ slate (Flag) |

Delivered: `apps/api/src/utils/trust.ts` (match level + per-athlete counts,
verified share) · badges on athlete profiles, directory cards, detailed
leaderboards (desktop + mobile), compare view, athlete dashboard, and per-match
trust on history/highlights · Tamil labels (போட்டி உறுதி / அகாடமி உறுதி /
அதிகாரி பதிவு / சுய பதிவு). Builds on the existing officials registry, dispute
flow, audit trail and verified-lock.

**Next:** trust-weighted leaderboard toggle ("Verified only"), trust badge on
share/Trading cards, scout filter by minimum trust level, academy trust score
(% academy-verified matches) in the public academy profile.

## Pillar 2 — Player DNA → Pathway Report ✅ Implemented (Phase 1)

`GET /athletes/me/pathway` + dashboard card (Growth Hub tab), EN/தமிழ் toggle:
form trend by month, DNA strengths/focus areas, attendance consistency (linked
academy student), one recommended drill for the weakest dimension, one
recommended course (cheapest published in the athlete's sport), and an
**explainable** trial-readiness score (match exposure 30 + verified share 30 +
attendance 25 + DNA 15 — every factor shown with its points).

**Next:** coach "scout view" of the same report for linked athletes (accepted
coach link required), monthly PDF/WhatsApp report push, drill library mapped
per dimension per sport, readiness history chart.

## Pillar 3 — AI Highlights (scorecard-narrated) ✅ Phase 1 / 🔜 Phase 2

`GET /matches/:id/highlights` auto-derives moments from scoring events across
all 7 sports: cricket fours/sixes/wickets/50s/100s, kabaddi super raids/tackles/
all-outs/big raids, football goals (incl. match-winner tag), basketball
three-pointers, volleyball aces/blocks, badminton/tennis aces/winners. Each
moment ships EN + TA captions and a WhatsApp share text; the scoreboard page
renders a swipeable moments strip. Honestly labelled "auto-generated from the
scorecard" — no fake video claims.

**Next (Phase 2):** real video pipeline needs storage (Cloudinary/video) +
uploads from scorers/cameramen; then vertical reel rendering (9:16 graphics
with scorebug), Tamil TTS commentary (Web Speech / TTS service), auto-post to
Instagram/WhatsApp channels.

## Pillar 4 — Prove Academy ROI ✅ Implemented (Phase 1)

`GET /academy-os/:id/roi` + ROI panel at the top of the portal Reports tab:
headline ("Sports Ghuru brought you N trials and ₹X in fees this month"),
trials received (month + all-time), conversion %, fees collected
(month/all-time) + outstanding, batch fill rate per batch and overall, and
students-at-risk (last-45-days attendance <60% or ≥25pt drop vs prior period).

**Next:** fee-collection reminders, at-risk WhatsApp alert to academy (needs
messaging provider), ROI over custom date range, exportable monthly ROI card
for academy marketing.

## Pillar 5 — Tournament-in-a-Box 🔜 Phase 2 (fixtures/standings already live)

Already live: registration, venues/officials, fixture generation, auto
standings, round advancement, fixture→match launch, tournament microsite pages.

Build next, in order:
1. **QR check-in** — per-registration token + organiser scan-to-check-in
   endpoint (needs `checkedInAt` fields), day-of attendance list.
2. **Age/eligibility verification** — validate participant age category against
   tournament `categoriesJson` at registration; flag mismatches to organiser.
3. **UPI entry collection** — Razorpay order per registration reusing the
   subscription verification pattern (HMAC + provider re-check); fee status on
   the registration record.
4. **Certificates** — printable participation/winner certificates from
   standings (public verify URL/QR per certificate).
5. **Sponsor page** — sponsor logos/placements on the tournament microsite
   (paid placement).
6. **Player auction** — draft board for franchise-style tournaments
   (sealed/sequential lots, budget caps) — largest item, needs its own spec.
7. **Live-stream graphics** — scorebug/lower-third overlays fed by the live
   SSE match stream (OBS/browser-source friendly page).

## Pillar 6 — Win Chennai Before India 🔶 Partially live → Phase 2

Live: region facets on detailed leaderboards, locality + region on athlete
profiles, 10 player regions (Chennai zones, OMR/ECR, Coimbatore, Madurai,
Trichy, Salem…), age-category profiles.

Next: locality leaderboards as first-class pages ("Best U-14 batter in
Velachery"), locality param on detailed leaderboard, school-league and
corporate-league categories (`competitionCategory` exists on matches),
girls/women + age-group competition filters on the matches hub, academy-vs-
academy rankings (by verified matches, trials converted, enrolments), and
**Tamil voice scoring** for scorers (speech-to-text → structured actions for
the 20 most common calls per sport).

## Pillar 7 — Make the Scorer the Hero 🔜 Phase 2

Live: scorer assignment/access, scorer-request flow, officials registry,
disputes, live console with big touch targets.

Next: scorer profiles with matches-scored + trust level (their matches inherit
OFFICIAL_SCORED), sunlight mode (black-on-yellow, extra-large targets,
one-hand/bottom-anchored scoring pad), voice input (see Pillar 6), ratings
after verified matches, and a **hire-a-scorer/official marketplace** (escrowed
booking modelled on coach bookings).

## Pillar 8 — Keep players' stats free ✅ Policy (do not regress)

Scorecards, points tables, basic profiles, trust badges and the pathway report
are free for athletes/parents. Monetise: academy subscriptions (₹999/₹2,499/
₹4,999), tournament organisers + sponsor placements, highlight/streaming
tooling, and advanced coach/scout reports (bulk export, opposition scouting).

## Pillar 9 — Sequencing

| Phase | Scope | Status |
|---|---|---|
| 1 | Trust engine + badges, Pathway report, Academy ROI, scorecard highlights, this roadmap | ✅ shipped with this change (31→32 E2E steps) |
| 2 | QR check-in, eligibility flags, UPI entry fees, certificates, locality leaderboards, academy trust score, scorer sunlight mode | ✅ Shipped (Phase 2, E2E step 34 + browser QA) |
| 3 | Highlight video links + Tamil TTS, auction board, sponsor pages, broadcast overlay graphics, scorer marketplace | ✅ Shipped (Phase 3, E2E step 35 + browser QA) |

**Open decisions for leadership:** Premium plan limits (UI says "unlimited",
DB seeds 10 locations/25 coaches) · media storage provider (Cloudinary/video)
· messaging provider (email/WhatsApp) for alerts and report delivery ·
test-database isolation so E2E matches stop polluting public leaderboards.
