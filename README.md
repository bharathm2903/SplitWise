# Split — React client (JavaScript)

Vite-powered SPA in **JavaScript** (`.js` / `.jsx`) for a Splitwise-style Rails 7 JSON API.

## Scripts

- `npm run dev` — Vite dev server (default [http://localhost:5173](http://localhost:5173))
- `npm run build` — production bundle to `dist/`
- `npm run preview` — preview production build
- `npm run lint` — ESLint
- `npm test` — Vitest

## Environment

Copy `.env.example` to `.env` and set:

- `VITE_API_BASE_URL` — Rails API origin without a trailing slash (e.g. `http://localhost:3000`).

The same value can be documented as `NEXT_PUBLIC_API_BASE_URL` if you later add a Next.js app; this Vite app only reads `VITE_*` variables.

## CORS

Configure Rails (`config/initializers/cors.rb` or rack-cors) to allow your frontend origin (e.g. `http://localhost:5173`) and `Authorization` / `Content-Type` headers as needed.

## API client

- `src/lib/api/client.js` — `fetch` wrapper: **no JSON body on GET**; query string only; `Authorization: Bearer <token>` when configured.
- Domain modules: `src/api/authApi.js`, `groupsApi.js`, `membersApi.js`, `categoriesApi.js`, `expensesApi.js`, `settlementsApi.js`, `usersApi.js`.

DTOs follow Rails **snake_case** in request/response objects (no separate TypeScript types file).

## Path alias

`@/` maps to `src/` (see `vite.config.js` and `jsconfig.json`).

## Auth UI

Routes: `/login`, `/signup` (Splitwise-inspired layout). They call `POST /login` and `POST /signup` via `src/api/authApi.js`. The API token and optional user are stored with **Zustand `persist`** (localStorage key `split-auth`); treat this as convenient for local dev, not high-security storage—see your README / threat model for production.

After sign-in, `GET /users/me` hydrates the dashboard via TanStack Query (`queryKey: ['me']`).

## API alignment (Rails contract)

The client matches your documented JSON API:

| Area | Notes |
|------|--------|
| `GET /up` | Handled in `getHealth()`; empty `{}` is fine. |
| `POST /signup` / `POST /login` | Flat `{ id, name, email, api_token, … }` normalized via `mapAuthResponse()` in `src/lib/authSession.js`. |
| `GET /users/me` | Flat user object (or wrapped) via `normalizeSingleEntity`. |
| `GET /groups` | Array or `{ groups }` via `extractArray`. |
| `GET /groups/:id` | Single group or first array element. |
| `GET /groups/common` | Empty body → `[]`. |
| `GET /groups/:id/balances` | `?simplified=true\|false`; member-style rows. |
| `POST /groups/:id/members` | `{ user_id, role, status }` (defaults in UI: `member` / `active`). |
| `GET /groups/:id/expenses` | **Index only** — query params; no `GET /groups/.../expenses/:id`. |
| `GET /expenses/:id` | Single expense (flat). |
| `POST /expenses` | `{ expense: { group_id, splits: [...], … } }` — splits **inside** `expense`. |
| `PATCH /expenses/:id` | Partial update (amount, splits, settled, …). |
| `DELETE /expenses/:id` | Delete expense (flat). |
| `GET /expenses` | Optional `group_id`, filters (see API cheat sheet). |
| `POST /categories` | `{ category: { icon, name, group_id } }`. |
| `GET/POST /settlements`, `POST /settlements/batch`, `POST /expenses/:id/settlement`, `DELETE /settlements/:id` | See `src/api/settlementsApi.js`. |

Tune **`src/constants/domain.js`** (`SETTLE_UP_STRATEGIES`, `SPLIT_TYPES`, `EXPENSE_STATUS_WHEN_PAID` / `EXPENSE_STATUS_WHEN_UNPAID` for mark-paid) if Rails enums differ.

## UI routes (authenticated)

- `/groups` — list from `GET /groups`
- `/groups/new` — `POST /groups`
- `/groups/:groupId` — tabs: overview, members & balances, simplified balances, expenses, categories + add member
- `/groups/:groupId/expenses/new` — `POST /expenses` with equal-split helper
