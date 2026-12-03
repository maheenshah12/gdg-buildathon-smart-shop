# SmartShop backend

FastAPI + Google Gen AI SDK + Supabase PostgreSQL. Business writes use real PostgreSQL transactions. Runtime has no simulated database or placeholder AI path. Frontend is outside this implementation.

## Current verification

See `IMPLEMENTATION_STATUS.md` for current results and limits. Hosted migrations and catalog audit are complete. Five genuine Urdu recordings passed through the actual voice endpoint on 2026-12-03. The follow-up non-live regression run passed 89 cases, separately from real Gemini/hosted audio checks. Earlier complete-suite results are retained as historical evidence; local PostgreSQL, mocks and live integrations are clearly distinguished.

## Windows setup

Python 3.12 was installed locally under `.python/` and dependencies installed in `.venv/`. The existing `.env` was preserved. From the repository root:

```powershell
cd backend
# On another machine with Python 3.12 installed:
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
# Only create a configuration file if it does not already exist:
if (!(Test-Path .env)) { Copy-Item .env.example .env }
$env:GEMINI_MODEL = 'gemini-3.5-flash-lite'
.\.venv\Scripts\python.exe -m scripts.check_connections
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

On this workstation, `.venv` is ready to use. If it needs rebuilding without `py`, run `.\.python\cpython-3.12.16-windows-x86_64-none\python.exe -m venv .venv`.

Swagger: <http://localhost:8000/docs>. OpenAPI: `/openapi.json` and the checked-in generated `openapi.json`. Public liveness: <http://localhost:8000/health>. Liveness does **not** claim external readiness. All business routes require a real Supabase user access token. No public demo bypass exists.

FFmpeg and ffprobe must be on PATH for voice. This workstation already has both. On another Windows workstation, install FFmpeg from its official linked Windows builds at <https://ffmpeg.org/download.html>, add its `bin` directory to PATH, and verify `ffmpeg -version` and `ffprobe -version`. No Docker Desktop is required.

## Configuration and model

`app/config.py` loads this directory's `.env` independently of the caller's working directory. Environment variables override the file. `SUPABASE_PUBLISHABLE_KEY` takes precedence over legacy `SUPABASE_ANON_KEY`; `SUPABASE_SECRET_KEY` takes precedence over `SUPABASE_SERVICE_ROLE_KEY`. Preferred names, when present, win even if empty. Never put secret keys in the frontend. All settings and safe defaults are in `.env.example`.

The existing `.env` now includes `GEMINI_MODEL=gemini-3.5-flash-lite`, added with user authorization while preserving credentials and other settings. It was verified for text, native function calling, image extraction and genuine Urdu audio. No fallback model is selected silently. Google's [model page](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite) lists audio/image input, function calling and structured output; its [pricing page](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite) lists a free tier. Discovery does not prove remaining quota or billing state. Google AI Plus is not assumed to provide API quota or Cloud credits. No paid service was activated.

`GEMINI_PROVIDER=developer` is the local and deployment default. Optional `vertex` uses ADC and requires an approved Google Cloud project. It was not tested. CORS defaults to `http://localhost:3000`; use comma-separated explicit frontend origins. Wildcard origins are discarded. PKR and Asia/Karachi are the supported business conventions.

## Database status and fresh-project setup

**The existing project's four migrations have already succeeded. Do not rerun them.** All 12 tables and the three service-only RPC entry points were verified through live REST behavior, including owner isolation and denied client writes. Constraint probes verified foreign keys, uniqueness and numeric/ledger checks. The user subsequently supplied SQL Editor catalog results: all 12 tables, 30 indexes, 12 policies, four functions, 63 reported constraints and 95 grant entries match the local reference. See `SCHEMA_CATALOG_AUDIT.json` for provenance and comparison limits, and `supabase/schema_snapshot.user_supplied.json` for the supplied snapshot. No database changes were needed. `supabase/verify_schema_readonly.sql` remains available for future read-only audits; REST itself does not expose these catalog definitions.

Existing Supabase project API keys cannot execute arbitrary SQL. There is no database password or authorized SQL connection in the supplied configuration.

For a completely new, empty project only:

1. Open the configured Supabase project dashboard, **SQL Editor**, **New query**.
2. Paste and run the complete contents of `supabase/migrations/001_initial_schema.sql`.
3. Run `002_security_policies.sql`, then `003_database_functions.sql` in separate queries.
4. Run `004_demo_seed.sql` to install the optional authenticated CLI seed operation. Installing it does not create demo records.
5. Run `.\.venv\Scripts\python.exe -m scripts.check_connections` again. The schema probe should return HTTP 200. Check all migration queries completed successfully; table existence alone does not prove functions/policies.
6. Sign in as a demo user and call `/me`, create a product, review a bill and confirm it, record a sale, and check `/stock` and `/sales`. `tests/test_supabase_live.py` provides opt-in hosted RPC/concurrency tests using a demo token.

These are initial migrations, not destructive reset scripts. Do not rerun `001` over an existing schema. If existing tables conflict, inspect and reconcile them rather than dropping data. API service-role reads are always shop-scoped. All transaction RPCs verify the verified user owns the shop, and are callable only by `service_role`. Authenticated clients have RLS-protected read access and no direct business write privileges. Owner-only policies cover every business table. Retry receipts are server-only.

## Demo user, token and synthetic data

Two dedicated accounts already exist. Reuse them: `.local/demo_account.json` contains the demo email/password and `.local/isolation_account.json` contains the separate tenant-testing identity. These files and their token files are excluded from Git and build contexts. Do not create more users. Refresh both existing accounts' access tokens without creating anything:

```powershell
.\.venv\Scripts\python.exe -m scripts.create_demo_account --existing-only --include-isolation-account
```

Obtain `session.access_token` through normal Supabase password sign-in; a publishable key is **not** a user token. `scripts/demo_login.py` also supports hidden password input. Never paste tokens into tracked files or shell transcripts.

```powershell
$env:SMARTSHOP_DEMO_ACCESS_TOKEN = Get-Content -Raw .local/demo_access_token.txt
.\.venv\Scripts\python.exe -m scripts.seed_demo --acknowledge-synthetic
```

The seed has already completed. Repeating it returns its original result without reseeding or resetting data. It authenticates the selected user and contains 25 familiar shop products, three fictional suppliers, 30 bills (27 confirmed, three review examples), 200 sales across recent months, 675 confirmed price observations, consistent stock movements and low-stock examples. Prices are illustrative synthetic values, not Pakistan market quotations. Live workflow tests append separately labeled `SYNTHETIC VERIFY` and `SYNTHETIC LIVE` records, so total shop counts exceed the baseline seed counts. All these records contribute to reports. Nothing is deleted after testing.

`tests/fixtures/synthetic_bill_*.png` are labeled generated invoices. `frontend_responses.synthetic.json` contains representative fixtures and an `is_demo` marker. Regenerate with `python -m scripts.generate_demo_assets`. These are test assets, never evidence of actual supplier purchases.

## Behavior and accounting

- Names/aliases match exactly first, including Urdu. Fuzzy/partial suggestions require explicit clarification. Variants and package sizes are preserved. Products can be created explicitly or through reviewed bills, never from a sale.
- Canonical units: `kg`, `L`, `piece`, `packet`. Grams/milliliters convert to compatible units. Dozens mean 12 indivisible units. Cartons require an explicit known pack size. Pack size is base units per carton and the reorder multiple. No inferred pack conversions.
- Sale override prices are per supplied input unit; stored product prices are per base unit. SQL validates stock, aggregates availability through sequential locked updates, calculates totals and commits all lines or none. Repeated product lines cannot oversell. Quantities/rates use four decimals; monetary totals round half-up to two.
- Stock corrections distinguish add/remove/set/price. Increasing quantity without acquisition cost makes average cost unknown. Removal retains the existing cost. Unknown cost is never zero profit.
- Extraction saves a draft only. Review replaces the editable document and requires its current version. Explicit receipt values survive blanket `all_items_received`. Financial warnings require acknowledgment. Confirmed bills are immutable; correction workflows beyond the MVP are not implemented.
- Purchases add actual receipts. Weighted average cost uses the normalized invoice rate on received goods when totals and delivery are undisputed. Unresolved short/over delivery, arithmetic/extraction uncertainty, or unallocated taxes/discounts/charges make the received acquisition cost unknown and propagate that uncertainty into stocked goods. No refund or payment is assumed. Price history remains the observed **invoice unit rate**, with actual receipt quantities as weights, even when effective acquisition cost is unknown.
- Price hikes use strictly greater than the configured threshold, comparable prior dates only. Historical alternatives use the lookback window. Flags can overlap and are never summed as independent losses.
- Supplier baskets use one base unit per product common to every included supplier and latest recorded rates. Coverage and dates are explicit. No common basket means no overall winner. Tied costs do not imply an exclusive winner.
- Sales dates use Asia/Karachi, timestamps use UTC. Revenue and known-cost estimated gross profit are separate. Reorder includes zero-sale calendar days, shorter history for new products, and cautious threshold suggestions when no sales exist.
- Chat/voice permit one mutation per logical request, with all sale lines in that mutation. Native Gemini tools are allowlisted and validated. The loop is capped. After a write commits, the server returns the actual result directly without another inference call. Read results may receive model summaries; the structured data remains authoritative.
- Uploads are bounded; images must have matching decoded format and safe dimensions. Audio signatures/codecs are inspected and decoded locally to bounded 16 kHz PCM WAV. No media is retained by default. Raw speech/transcripts are not stored in audit rows. Model processing sends the submitted media/text to Gemini.
- Idempotency is transactional and serialized per shop. The original client key must be reused after uncertain transport failures. Do not create a fresh key to retry the same sale. Clarifications require a complete resubmission; no hidden conversational state is stored.

## Tests

```powershell
.\.venv\Scripts\python.exe -m pytest -q
# Optional real Gemini probes, bounded and quota-consuming:
$env:GEMINI_MODEL = 'gemini-3.5-flash-lite'
$env:SMARTSHOP_LIVE_GEMINI = '1'
.\.venv\Scripts\python.exe -m pytest tests/test_live.py -q
Remove-Item Env:SMARTSHOP_LIVE_GEMINI
```

Five genuine recordings in ignored `.local/audio-tests` have passed actual endpoint testing. Results are in `URDU_AUDIO_VERIFICATION.json`; full transcripts remain private in `.local/audio-tests/voice_results_scriptfix.json`. To resume the same checked run without repeating successful mutations, use `.\.venv\Scripts\python.exe -m scripts.verify_urdu_audio --execute-demo-commands --run-id scriptfix`. A different run ID intentionally executes new test transactions. For an additional transcription-only probe, set `SMARTSHOP_TEST_AUDIO` to a genuine recording and run the corresponding opt-in pytest case.

An isolated PostgreSQL 18 cluster was created under ignored `.local/pgdata`, listening only on `127.0.0.1:55432`. It is separate from any default PostgreSQL service and hosted Supabase. To start it if stopped:

```powershell
& 'C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe' -D .local\pgdata -l .local\postgres.log -o '-h 127.0.0.1 -p 55432' start
.\.venv\Scripts\python.exe -m scripts.setup_local_test_db
$env:SMARTSHOP_TEST_DSN = 'host=127.0.0.1 port=55432 dbname=smartshop_test user=postgres'
.\.venv\Scripts\python.exe -m pytest -q
& 'C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe' -D .local\pgdata stop
```

On another workstation, install PostgreSQL, run `initdb` into a new backend-local test folder, then use the commands above. The setup script uses local auth stubs solely to test the same PostgreSQL migrations/RLS/functions; it does not simulate persistence. Tests reject non-local or non-test DSNs. Test records are retained in the isolated database, never deleted from a hosted shop.

The local test database is already initialized on this workstation; skip `scripts.setup_local_test_db` here. Do not run setup scripts against the hosted project.

For the complete suite, keep the local API on port 8000 running with the model setting above and the isolated PostgreSQL cluster running, then use another PowerShell terminal:

```powershell
cd D:\gdg-buildathon-smart-shop\backend
.\.venv\Scripts\python.exe -m scripts.create_demo_account --existing-only --include-isolation-account
$env:GEMINI_MODEL = 'gemini-3.5-flash-lite'
$env:SMARTSHOP_LIVE_HOSTED = '1'
$env:SMARTSHOP_LIVE_SUPABASE = '1'
$env:SMARTSHOP_LIVE_GEMINI = '1'
$env:SMARTSHOP_DEMO_ACCESS_TOKEN = Get-Content -Raw .local/demo_access_token.txt
$env:SMARTSHOP_TEST_DSN = 'host=127.0.0.1 port=55432 dbname=smartshop_test user=postgres'
.\.venv\Scripts\python.exe -m scripts.verify_live_schema
.\.venv\Scripts\python.exe -m pytest -q --basetemp=.local\pytest-full --junitxml=.local\pytest-full.xml
```

Real Gemini tests consume available API quota. Hosted tests append synthetic records to the existing demo account. `tests/test_hosted_workflows.py` uses actual local HTTP, Supabase and Gemini, with no mocks. Its Windows TTS fixture is synthetic English speech and remains separate from the five genuine Urdu recordings. Historical live evidence is in `LIVE_WORKFLOW_EVIDENCE.json` and `LIVE_SCHEMA_VERIFICATION.json`; current audio evidence is in `URDU_AUDIO_VERIFICATION.json`.

Routine tests mock only boundaries as stated in test files; the PostgreSQL suite exercises genuine locking, concurrency, rollback and policies. Hosted tests are separately opt-in and must use a dedicated demo account. Current report reads paginate up to 100,000 rows per table and then fail explicitly; this is an MVP, not a measured scalability guarantee. A shop-level write lock favors simple integrity over high-volume throughput. No deployment/load test was run.

## Structure

```text
app/
  main.py config.py database.py dependencies.py
  agents/       Gemini client, structured extraction and native tool loop
  routes/       authenticated API
  schemas/      strict Pydantic request/extraction models
  services/     matching, units, inventory, bill checks, reports and reorder
  utils/        decimal/date helpers, safe media validation
supabase/migrations/  schema, RLS, atomic RPCs, optional synthetic seed
scripts/        connectivity, login, seed, test setup, fixtures and OpenAPI
tests/          calculation/API/agent tests, real PostgreSQL and opt-in live tests
API_CONTRACT.md openapi.json DEPLOYMENT.md IMPLEMENTATION_STATUS.md
```

Deployment preparation and exact approval-gated commands are in `DEPLOYMENT.md`. Nothing was provisioned, deployed, pushed, or billed by this implementation.

## Integrated deployment handover (2026-12-03)

Cloud Run is deployed at <https://smart-shop-backend-658293569276.asia-south1.run.app>. The complete checkout is `D:\gdg-buildathon-smart-shop-integrated`. Frontend build, browser workflows and 93 integrated backend regressions passed; see `DEPLOYMENT_STATUS.md` and the integrated root `MANUAL_PUBLISHING.md`. All Git publication is reserved to the user. Credentials, installed runtimes and recordings remain in the original ignored local directory rather than being copied into the shared repository. Do not rerun completed migrations or seeding.
