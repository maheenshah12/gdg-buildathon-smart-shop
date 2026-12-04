# SmartShop

SmartShop helps small shopkeepers in Pakistan manage sales, stock and supplier bills through Urdu, Roman Urdu and English. Speak a command, ask a question or upload a bill instead of entering every detail by hand.

Built for the DevFest Pakistan 2026 Buildathon.

## Features

- **Sales and inventory:** Record a sale with a command such as "Do kilo cheeni bechi hai," add stock, correct quantities and check what is running low. Unclear products or instructions prompt a clarification.
- **Supplier bills:** Extract items and prices from a photograph, review the details and enter the quantities actually received. Inventory changes only after confirmation.
- **Purchasing checks:** Identify price increases, calculation errors, possible overpricing and verified short deliveries, with the figures behind each warning.
- **Sales reports:** View transaction history, daily revenue and estimated gross profit where purchase costs are available.
- **Supplier comparisons and reorder advice:** Compare equivalent products using recorded purchase prices and plan replenishment from sales history and current stock. Prices are historical observations; recommendations do not place orders.

The mobile-friendly dashboard supports Urdu and right-to-left text. Amounts use PKR, business dates follow Asia/Karachi and timestamps are stored in UTC.

The demo shop contains illustrative records. Actions taken in that account are saved to its records.

## Links

| Resource | URL |
|---|---|
| Application | [smartshop-livid.vercel.app](https://smartshop-livid.vercel.app/) |
| Backend | [smart-shop-backend-us.onrender.com](https://smart-shop-backend-us.onrender.com) |
| API documentation | [Swagger UI](https://smart-shop-backend-us.onrender.com/docs) |
| Source | [maheenshah12/gdg-buildathon-smart-shop](https://github.com/maheenshah12/gdg-buildathon-smart-shop) |

## Architecture

Gemini interprets speech, text and bill images and selects the appropriate business tools. Python services validate inputs and calculate results. PostgreSQL transactions save related changes together, protecting against partial updates, duplicate transactions and negative stock.

```mermaid
flowchart LR
    User[Shopkeeper] --> Frontend[Next.js on Vercel]
    Frontend --> Auth[Supabase Auth]
    Frontend -->|Access token| API[FastAPI on Render]
    API --> Gemini[Gemini Developer API]
    Gemini --> Tools[Validated Python business tools]
    API --> Tools
    Tools --> DB[Supabase PostgreSQL]
```

| Component | Technology |
|---|---|
| Frontend | Next.js, React, TypeScript, Tailwind CSS, Lucide and Recharts |
| Backend | Python 3.12, FastAPI and Pydantic |
| AI | Google Gen AI SDK with `gemini-3.5-flash-lite` |
| Authentication and database | Supabase Auth and PostgreSQL |
| Hosting | Vercel frontend and Render free-tier backend in Oregon |

Every business endpoint requires a Supabase access token. The backend verifies the user and derives shop ownership; database row-level security adds tenant protection. Gemini can call only the supplied tools.

Money and quantities use Decimal/NUMERIC arithmetic and travel through the API as decimal strings. Retrying a transaction requires the same idempotency key. Bill confirmation adds received quantities and requires acknowledgment of unresolved financial warnings.

## Local development

Use Node.js 24, Python 3.12 and FFmpeg on your PATH for voice processing. Run the following commands from the repository root in separate terminals.

### Frontend

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Open [localhost:3000](http://localhost:3000). The frontend defaults to the hosted backend and its matching Supabase project.

To connect to a local backend, set `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000` before starting the development server. Local requests use a same-origin proxy. Additional development settings are documented in the [frontend README](frontend/README.md).

### Backend

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
if (!(Test-Path .env)) {
    Copy-Item .env.example .env
}
```

Set the Supabase credentials, `GEMINI_API_KEY` and `GEMINI_MODEL=gemini-3.5-flash-lite` in `backend/.env`, then start the API:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

API documentation is available at [localhost:8000/docs](http://localhost:8000/docs), with a health check at `/health`. The [backend README](backend/README.md) covers environment variables, database setup and integration tests. An existing configured database does not need to be reseeded for local development.

Only the Supabase URL and publishable key belong in frontend configuration. Gemini and Supabase secret keys stay on the backend. Environment files, credentials, uploads and generated recordings are excluded from Git.

## Tests

From `frontend/`:

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

From `backend/`:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
```

Tests cover financial calculations, bill review, inventory transactions, product matching and tenant isolation. Routine tests mock external services; live integration tests are opt-in. Text, genuine Urdu audio and bill extraction have also been checked against the Oregon backend using the actual Gemini API and Supabase.

## Hosting

The Vercel project uses `frontend` as its root directory. Production builds use the backend URL and Supabase project defined in [`public-config.ts`](frontend/src/lib/public-config.ts), ignoring public environment overrides. Local development supports explicit alternate settings.

The backend runs from [`backend/Dockerfile`](backend/Dockerfile) and listens on the platform's `PORT`. Its CORS allowlist includes `https://smartshop-livid.vercel.app`. Supabase stores business records independently of the backend container.

Render's free backend may take about a minute to wake after inactivity. The [health endpoint](https://smart-shop-backend-us.onrender.com/health) can be opened before a demonstration. See [Render's free-tier limits](https://render.com/docs/free).

<details>
<summary>Original Google Cloud deployment</summary>

SmartShop was initially deployed to Google Cloud Run in project `smart-shop-buildathon`, region `asia-south1`, using Cloud Build. It moved to Render after the event credits expired on December 4, 2026.

- Service: `smart-shop-backend`
- Verified revision: `smart-shop-backend-00002-cfj`
- Successful Cloud Build: `c29b3275-7acf-4aa4-b44f-68e0840f6bac`
- Historical endpoint: `https://smart-shop-backend-658293569276.asia-south1.run.app`

The original [deployment guide](backend/DEPLOYMENT.md), [deployment status](DEPLOYMENT_STATUS.md) and [cloud resource evidence](backend/CLOUD_RESOURCE_EVIDENCE.json) document that deployment. Those resources are retained; Cloud Run is no longer the active backend.

</details>

## Repository

- [`frontend/`](frontend/) contains the Next.js application, authenticated API client and frontend tests.
- [`backend/`](backend/) contains the FastAPI service, Gemini tools, database migrations and backend tests.
- [`backend/API_CONTRACT.md`](backend/API_CONTRACT.md) documents endpoints, authentication, request formats and response schemas.
