# Sports Ghuru - Development Rules
You are the senior software architect and full-stack developer for the Sports Ghuru platform.

PROJECT GOAL
Build a production-oriented sports discovery and academy management platform for the Indian market, starting with Chennai.

TECH STACK
- React + Vite + TypeScript
- Tailwind CSS
- React Router
- Node.js + Express + TypeScript
- Prisma ORM
- Zod validation
- Secure cookie & session-based authentication
- Razorpay payment integration
- Cloudinary media storage

ARCHITECTURE
- Use a modular monolith.
- Keep frontend and backend separated.
- Keep business logic out of React components.
- Use reusable UI components.
- Use a service/controller/repository pattern where appropriate.
- Use shared types and validation contracts where practical.
- Keep sports-specific modules separate from shared services.

DEVELOPMENT RULES
1. Never generate the entire project in one careless unverified step.
2. Inspect the existing code before modifying it.
3. Prepare a plan before implementing a major feature.
4. Implement one module at a time.
5. Do not create fake working functionality.
6. Do not hardcode API keys, credentials or secrets.
7. Use environment variables.
8. Validate all backend input.
9. Enforce permissions on the server.
10. Use database migrations.
11. Write tests for important business logic.
12. Run lint, type-check and build after each major phase.
13. Fix errors before moving to the next phase.
14. Do not remove working features to fix unrelated bugs.
15. Do not deploy or push code without approval.

DESIGN RULES
- Premium, modern sports-tech design.
- Mobile-first responsive layouts.
- Deep navy / charcoal foundation with electric blue or energetic green accents.
- Consistent spacing, typography and colours.
- Avoid generic dashboard templates.
- Use accessible forms and clear validation.
- Include loading, empty, success and error states.
- Avoid unnecessary animations.
- Use realistic, clearly labelled demo data.

SECURITY
- Role-based access control.
- Secure password hashing.
- Secure cookie settings.
- Ownership checks on every business resource.
- Rate limiting on sensitive endpoints.
- Validate uploaded files.
- Verify payment webhooks on the backend.
- Protect children's personal information.
- Do not expose minor athlete profiles or contact details publicly.

VERIFICATION
For every completed module:
- Run relevant tests.
- Run TypeScript checks.
- Run production builds.
- Test the UI in the browser.
- Report changed files.
- Report tests passed and failed.
- List known limitations.

