# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. Its presentation, logic, and data tiers are implemented and covered by focused contract tests.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

- Presentation tier decision: Keep endpoint loading and accessible loading, error, empty, and success states in the shared `CapabilityCard`; each route component supplies its endpoint and presentation.
- Logic tier decision: Keep validation and capability behavior in explicit service functions; route handlers delegate and forward errors to the shared Express error handler.
- Data tier decision: Enforce required fields and basic value constraints in Mongoose schemas. Keep seed writes idempotent and preserve unrelated data.
- Activity tracking approach: Accept existing user/team IDs, a non-empty type, and positive minutes; store one point per minute and set `occurredAt` on the server.
- Team management approach: Require a name and mascot, default members to an empty array, and reject malformed or nonexistent member IDs.
- Leaderboard approach: Sum activity points by team, include teams with no activities at zero, sort descending by points with team name as a stable tie-breaker, and assign 1-based ranks.
- Workout suggestions approach: Match normalized email addresses, prioritize workouts matching the user's latest recognizable activity focus in the last 30 days, otherwise use the user's fitness goal, and include a reason. Unknown users receive `404`.

## Test plan

- `npm run test:data --prefix octofit-tracker/backend` — passed (5 tests); checks model constraints and idempotent, non-destructive seeding.
- `npm run test:api --prefix octofit-tracker/backend` — passed (4 tests); checks endpoint validation, persistence, ranking, and recommendations.
- `npm test --prefix octofit-tracker/backend` — passed (9 tests across 2 files); confirms the complete backend contract suite.
- `npm test --prefix octofit-tracker/frontend` — passed (15 tests); checks API-backed content and accessible loading, empty, and error states.
- `npm run build --prefix octofit-tracker/backend` — passed; TypeScript type-check.
- `npm run build --prefix octofit-tracker/frontend` — passed; TypeScript type-check and Vite production build.
