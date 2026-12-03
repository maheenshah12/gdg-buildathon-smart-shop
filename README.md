# SmartShop

SmartShop helps small shopkeepers in Pakistan keep track of sales, stock and supplier bills. Speak or type in Urdu, Roman Urdu or English, or upload a bill instead of entering every item by hand.

Built for the DevFest Pakistan 2026 Buildathon.

## What you can do

- **Record sales and manage stock.** Say “Do kilo cheeni bechi hai” to record a sale, add a delivery to stock, correct a quantity or check what is running low. SmartShop asks for clarification when a product or instruction is unclear.
- **Review supplier bills.** Upload a photo, check the extracted details, match products and enter the quantities you actually received. Stock changes only after you review and confirm the bill.
- **Spot purchasing issues.** See price increases, calculation errors, possible overpricing and verified short deliveries, with the figures behind each warning. These are issues to review with a supplier; the app does not assume fraud or a refund.
- **Understand your sales.** View sales history, daily revenue and stock levels. Revenue is shown separately from estimated profit, which depends on the purchase costs available.
- **Compare suppliers and plan purchases.** Compare equivalent products using recorded purchase prices, then get reorder suggestions based on sales history, current stock and safety stock. Prices are historical, and suggestions do not place orders.

The mobile-friendly dashboard supports Urdu and right-to-left text. Its production views use saved backend records. The demo shop contains clearly labelled synthetic data; actions taken in that shop still make real changes to its records. Development preview data is kept separate.

Amounts use PKR, business dates follow Asia/Karachi and timestamps are stored in UTC.

## Try it

| Resource | Link |
|---|---|
| Frontend | [smartshop-livid.vercel.app](https://smartshop-livid.vercel.app/) |
| Backend | [Cloud Run service](https://smart-shop-backend-658293569276.asia-south1.run.app) |
| API explorer | [Swagger UI](https://smart-shop-backend-658293569276.asia-south1.run.app/docs) |
| Repository | [maheenshah12/gdg-buildathon-smart-shop](https://github.com/maheenshah12/gdg-buildathon-smart-shop) |

The backend is deployed, and the integrated frontend has been tested locally against it. Publish this branch through the existing Vercel workflow to make the latest presentation changes visible on the public site. [Manual publishing](MANUAL_PUBLISHING.md) covers that handover.

## How it works

Gemini handles language, audio transcription and bill extraction, then selects from the tools provided by the backend. Python services validate the request and calculate the result. PostgreSQL saves related changes in one transaction, so a failed sale cannot leave inventory partly updated.

```mermaid
flowchart LR
    User[Shopkeeper] --> Frontend[Next.js on Vercel]
    Frontend --> Auth[Supabase Auth]
    Frontend -->|Access token| API[FastAPI on Cloud Run]
    API --> Gemini[Gemini Developer API]
    Gemini --> Tools[Business tools]
    API --> Services[Python services]
    Tools --> Services
    Services --> DB[Supabase PostgreSQL transactions]
```

| Part | Built with |
|---|---|
| Frontend | Next.js 16.5, React 19, TypeScript, Tailwind CSS, shadcn-style components, Lucide and Recharts |
| Backend | Python 3.12, FastAPI, Pydantic and the Google Gen AI SDK |
| AI model | Gemini Developer API, `gemini-3.5-flash-lite` |
| Authentication and database | Supabase Auth and hosted PostgreSQL |
| Hosting | Vercel for the frontend; Google Cloud Run and remote Cloud Build for the backend |

The model can call only the supplied business tools. It has no access to arbitrary SQL, shell commands, network requests or another shop's records. Sales and confirmed purchases use database transactions, protect against negative stock and handle repeated requests without duplicating a transaction.

### Project layout

```text
frontend/
  src/app/             Pages and layouts
  src/components/      Dashboard, assistant, bills and reports
  src/lib/api/         Authenticated API client
  src/lib/adapters/    Backend data adapters and separate development previews
  tests/               Financial calculations and bill review tests
backend/
  app/                 Routes, agent, services, schemas and utilities
  supabase/migrations/ Database schema and functions
  scripts/             Setup and verification scripts
  tests/               Automated and opt-in integration tests
  API_CONTRACT.md      Endpoints, requests and responses
  DEPLOYMENT.md        Cloud Run setup and commands
```

## Run locally

Local development does not need Docker Desktop or a local language model. The frontend was tested with Node.js 24; the backend uses Python 3.12.

### Frontend

From the integrated checkout, run:

```powershell
cd D:\gdg-buildathon-smart-shop-integrated\frontend
npm.cmd ci
npm.cmd run dev -- --hostname 127.0.0.1 --port 3000
```

Open [localhost:3000](http://127.0.0.1:3000). The defaults in `frontend/src/lib/public-config.ts` connect to the deployed backend and its matching Supabase project. This setup needs no new Vercel environment variables.

To use a local backend, set `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000` before starting the frontend. For a different Supabase project, supply the matching public Supabase settings as described in the [frontend README](frontend/README.md). Production ignores HTTP and localhost backend overrides; the default Cloud Run URL stays paired with its Supabase project. The previous Vercel build used a different project, and accounts have not been migrated between them.

During development, requests go through a same-origin proxy with a 130-second timeout. Production browsers connect directly to Cloud Run, where CORS allows the configured frontend origin and requests have a 120-second limit.

### Backend

The existing local installation and private credentials remain in the original backend folder:

```powershell
cd D:\gdg-buildathon-smart-shop\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Open [local API docs](http://127.0.0.1:8000/docs) or [health](http://127.0.0.1:8000/health). For a fresh installation, follow the [backend README](backend/README.md), including dependency installation and environment setup. Copy `.env.example` only if `.env` does not already exist.

The existing hosted database already has all four migrations and demo data. Keep those records as they are; setup does not require rerunning migrations, reseeding or resetting inventory.

The existing demo login is saved privately at `D:\gdg-buildathon-smart-shop\backend\.local\demo_account.json`. Passwords, tokens, recordings, virtual environments and cloud credentials belong outside the published checkout.

## API and data protection

The main endpoints are `/voice`, `/chat`, `/bill`, `/stock`, `/sales`, `/suppliers/compare` and `/reorder`, without an extra prefix. The [API contract](backend/API_CONTRACT.md) documents authentication, supporting endpoints, multipart fields, bill review, response schemas and errors.

Every business request needs a Supabase bearer token. The backend verifies the user and derives shop ownership, with row-level security providing database protection. The frontend sends business changes through FastAPI. Only the API URL, Supabase URL and publishable key belong in frontend configuration; Gemini and Supabase secret keys stay on the backend in Secret Manager.

Money and quantities use Decimal/NUMERIC arithmetic and are returned as decimal strings. Clients keep the same idempotency key when retrying an action. Bill confirmation adds received quantities, preserves reported shortages and requires acknowledgment of unresolved financial warnings. Unknown costs remain explicit.

## Tests

Run the frontend checks with:

```powershell
cd D:\gdg-buildathon-smart-shop-integrated\frontend
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

Backend test commands and opt-in integration settings are in the [backend README](backend/README.md). The latest recorded verification results are:

| Check | Result |
|---|---|
| Frontend TypeScript, lint and production build | Passed |
| Frontend regression tests | 8 passed |
| Selected backend regression tests | 100 passed, including 15 against an isolated PostgreSQL database |
| Deployed API checks after presentation cleanup | 15 passed using Cloud Run, Gemini and hosted Supabase |
| Browser checks after presentation cleanup | 10 passed across login, dashboard, stock, sales, bills, suppliers, reorder and multilingual search |

Routine backend tests use mocked external integrations; the deployed API checks use real services. Seed and opt-in live tests were excluded from the backend regression command. Earlier integration runs also covered 25 deployed API checks and 26 browser workflows, including a deliberately interrupted request whose successful retry reached the real backend.

Voice testing replayed a genuine Urdu recording through a virtual microphone and the browser's recorder. Physical microphone permissions, wider dialect and background-noise coverage, and production load remain untested. Signup validation was checked without creating another account; email delivery and confirmation still need a dashboard check. Earlier live integration results are retained separately from this verification run.

The [presentation cleanup report](PRESENTATION_CLEANUP.md) covers the latest name changes, three genuine Urdu recordings tested through the deployed voice endpoint, and manual publishing commands.

See the [frontend test record](frontend/VERIFICATION.json), [deployed API results](backend/PRODUCTION_VERIFICATION.json), [backend implementation status](backend/IMPLEMENTATION_STATUS.md) and [repository audit](REPOSITORY_AUDIT.json) for the full details.

## Deployment and running costs

Cloud Run runs in `asia-south1` with 1 vCPU, 512 MiB memory, request-based billing, zero minimum instances and a maximum of two instances. Four Secret Manager versions are pinned in the service configuration. The build excludes local environments, recordings, dependencies, tests and private artifacts; it uses remote Cloud Build rather than a local Docker engine.

The [deployment guide](backend/DEPLOYMENT.md) contains the commands and required configuration. [Deployment status](DEPLOYMENT_STATUS.md) and the [cloud resource record](backend/CLOUD_RESOURCE_EVIDENCE.json) describe what was deployed. Public frontend verification follows manual publication; email confirmation URLs and delivery also need the checks in [the handover](MANUAL_PUBLISHING.md).

The supplied USD 5 event credit has a stated expiry of **December 4, 2026 at 08:50 PKT**. The event billing association was verified, but the remaining balance and actual charges were not independently checked in Billing Reports. Instance limits do not cap spending, and stored images, secrets, source files and usage can remain chargeable after the credit expires. The handover includes monitoring and optional service-disable commands; nothing is automatically disabled or deleted. Google AI Plus does not itself provide Gemini API quota or Cloud credits.

---

Less manual work. Smarter business. Better decisions.
