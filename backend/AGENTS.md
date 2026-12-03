# SmartShop | Backend Implementation Instructions

## 1. Objective and execution rules

Implement SmartShop's complete backend, not a simulated chatbot/dashboard. Read root instructions. Work inside `backend/`, preserving the existing `.env` and frontend API paths. Inspect existing code before editing. Install dependencies locally, implement every phase and fix test failures. Ask only for essential authorization or unavailable credentials; continue independent work. Real persistence and AI calls are required outside tests. Do not provision, deploy, push, enable billing or reset databases without explicit approval.

## 2. Stack and structure

Use Python 3.11 or 3.12, FastAPI, Uvicorn, `google-genai`, Supabase Python SDK, Pydantic v2 / pydantic-settings, python-multipart, Pillow, HTTPX, pytest. Use standard Python and PostgreSQL for deterministic logic. Select compatible dependency versions, test them and record them in `requirements.txt`. Do not use deprecated Gemini SDKs, LangChain, LangGraph, Redis, Celery, Kubernetes, vector databases, local LLMs or another AI provider. FFmpeg is optional for browser audio format conversion, only if required. No Docker Desktop for local development.

Structure: `app/` (main, config, database, dependencies; agents, routes, services, schemas, utils), `supabase/migrations/` (001_initial_schema.sql, 002_security_policies.sql, 003_database_functions.sql), `scripts/` (seed_demo.py, check_connections.py), `tests/`, `.env.example`, `.gitignore`, `.dockerignore`, `requirements.txt`, `Dockerfile`, `README.md`, `API_CONTRACT.md`.

## 3. Existing environment and AI resources

Load `backend/.env` consistently regardless of invocation directory. Use the existing names below. Support legacy Supabase names `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` as optional aliases if already present; prefer publishable/secret names and document precedence. Never force credential regeneration or silently overwrite configuration.

Create `.env.example` with placeholders and safe defaults only:

```env
APP_ENV=development
APP_NAME=SmartShop
PORT=8000
SUPABASE_URL=
SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
GEMINI_API_KEY=
GEMINI_PROVIDER=developer
GEMINI_MODEL=
GOOGLE_CLOUD_PROJECT=
GOOGLE_CLOUD_LOCATION=global
FRONTEND_ORIGINS=http://localhost:3000
BUSINESS_TIMEZONE=Asia/Karachi
DEFAULT_CURRENCY=PKR
PRICE_HIKE_THRESHOLD_PERCENT=5
BILL_ROUNDING_TOLERANCE_PKR=1
SALES_LOOKBACK_DAYS=30
REORDER_COVERAGE_DAYS=7
SAFETY_STOCK_DAYS=2
SUPPLIER_LOOKBACK_DAYS=30
MAX_AGENT_TOOL_CALLS=5
MAX_IMAGE_SIZE_MB=10
MAX_AUDIO_SIZE_MB=10
MAX_AUDIO_DURATION_SECONDS=60
```

Use `GEMINI_PROVIDER=developer` with `google-genai` and the existing API key locally and on Cloud Run. Optional `vertex` mode may use Cloud ADC but is not required. Verify an available free-tier Flash model supporting audio, image, structured output and function calling via official docs/model discovery. Preserve a compatible configured model; document any required change. Never switch silently to paid-only models or assume quotas.

Run bounded connectivity checks with safe diagnostics. Existing Supabase API keys do not grant arbitrary SQL execution: generate migrations and provide SQL Editor instructions unless authorized SQL access exists. Report connectivity and applied schema status separately; do not claim unverified migrations.

Never leak secrets in logs, errors, tests, Docker layers or build context. Secret/service-role keys bypass RLS; publishable keys are for the frontend/auth context.

## 4. Database and transactional integrity

Create executable, ordered Supabase PostgreSQL migrations with UUID primary keys, foreign keys, indexes, unique and check constraints, sensible nullability, UTC timestamps and `NUMERIC` for money and quantities. Use Python `Decimal` for business arithmetic and explicit rounding; document JSON decimal representation in the API contract. Use business-local dates for reporting. Enforce consistent shop ownership on cross-table references (e.g., composite foreign keys where practical).

Tables (field names may be refined consistently):

- `shops`: id, owner_id referencing auth.users, name, location, preferred_language, created_at, updated_at. MVP: one default shop per user, provisioned atomically on first authenticated access.
- `products`: id, shop_id, name, normalized_name, aliases (Urdu/Roman Urdu/English), category, brand, base unit, pack_size/conversion metadata, selling_price (nullable), timestamps. Distinguish variants and package sizes.
- `stock`: id, shop_id, product_id, quantity, average_cost (nullable), low_stock_threshold, updated_at. Unique shop/product; never negative.
- `sales`: id, shop_id, product_id, quantity, unit_price, total_amount, cost_at_sale (nullable), input_source, transaction_id, created_at. Multi-item sales share a transaction_id.
- `suppliers`: id, shop_id, name, normalized_name, contact, location, created_at.
- `bills`: id, shop_id, supplier_id (nullable in draft), raw supplier name, invoice_number, invoice_date, declared_total, calculated_total, subtotal, discount, tax, other_charges, status (`pending_review`, `confirmed`, `cancelled`), extraction_warnings, image_hash, created_at, updated_at, confirmed_at. Store confidence/uncertainty only when actually supported; do not manufacture numeric confidence. Draft fields may be null.
- `bill_items`: id, bill_id, shop_id, product_id (nullable in draft), raw_product_name, quantity, received_quantity (nullable until verified), unit, pack_size, unit_rate, line_total, calculated_line_total, normalized quantity/rate, previous_rate, price_change_percent, created_at. Preserve both raw and normalized purchase units where appropriate.
- `price_history`: id, shop_id, product_id, supplier_id, bill_item_id, normalized unit_rate, purchase_quantity, purchase_date, created_at. Confirmed purchases only; unique bill_item_id; retain underlying invoice data.
- `stock_movements`: id, shop_id, product_id, movement_type (`purchase`, `sale`, `adjustment`), quantity_change, previous_quantity, new_quantity, reference_id, reason, created_at.
- `bill_flags`: id, shop_id, bill_id, bill_item_id (nullable), flag_type, severity, message, details, created_at.
- `agent_actions`: id, shop_id, user_id, input_source, transcript or text, intent, tool_name, status, response_message, result_data, created_at. Limit sensitive data and do not store raw audio unnecessarily.
- `idempotency_keys`: id, shop_id, operation, idempotency_key, request_hash, response_data, created_at; unique scoped key.

Implement SQL RPCs or another genuine PostgreSQL transaction mechanism for sale recording, stock adjustment and bill confirmation. Validate all items and ownership in the transaction, lock rows consistently, update stock and insert related records atomically. Roll back the entire operation on failure. Never implement a multi-table mutation as unrelated Supabase REST calls while claiming it is atomic. Use idempotency inside the transaction, including concurrent retries; same key + same request returns the original result, same key + different request returns a conflict. Confirmation must be idempotent by bill ID as well. Validate mutation preconditions and handle concurrent edits. Use a draft version or updated_at check for bill review if needed.

## 5. Authentication and security

Frontend handles Supabase signup/login. All business endpoints require `Authorization: Bearer <supabase_access_token>`. Verify with a supported Supabase authentication method (e.g., server-side `auth.get_user(token)`); do not merely decode JWT claims. Return 401 for missing/invalid tokens and distinguish external service failure where applicable. Derive the authenticated user and shop on the server; never trust IDs from model or request. Do not mutate shared Supabase client auth state across requests.

Enable RLS on all business tables. Define owner-based read policies and restrict direct writes that could bypass business invariants. Privileged RPCs must not be callable by anonymous or unauthorized roles; explicitly revoke default PUBLIC execution, grant narrowly and use a safe search_path with qualified objects. If using the secret key/service role, scope every query and transaction by the verified owner/shop; RLS alone will not protect those operations. Never return other shops' records. Use no public demo auth bypass.

Use explicit CORS allowlisted origins (local frontend and later Vercel). Validate input length, content type, file signatures, decoded media size, audio duration and image dimensions; reject unsafe or unsupported uploads. Use bounded temporary files and clean them up. Do not permanently retain media by default. Treat user text and invoice contents as untrusted data, never instructions to alter system policy. Gemini cannot access arbitrary SQL, shell, network tools or other users' data. Avoid logging sensitive transcripts or bill contents unnecessarily.

## 6. Agent architecture and behaviour

Use one Gemini orchestrator with six specialized tools backed by actual Python services:

- `record_sale`: record one or multiple product sales.
- `update_stock`: explicit addition, correction, removal or selling-price update.
- `read_bill`: extract structured data from an uploaded bill.
- `check_bill`: deterministically validate the bill and report flags.
- `compare_suppliers`: historical wholesaler comparison.
- `get_reorder_advice`: deterministic replenishment recommendations.

Expose supporting read-only tools as required (`search_products`, `get_stock`, `get_sales`, `get_recent_actions`, bill lookup). Use native Gemini function declarations and a bounded controlled function-calling loop for natural-language chat/voice. Validate arguments with Pydantic, dispatch only allowlisted functions and return actual tool results to Gemini. For `/bill`, the uploaded file itself triggers the specialized read_bill/check_bill workflow; do not route binary data through arbitrary function arguments or waste an additional model call to infer obvious intent. Dashboard GET routes call deterministic services directly.

The agent must understand Urdu, Roman Urdu and English. Respond in the user's language/script when practical, using short, clear wording. Never fabricate prices, product IDs, quantities, supplier records or results. Recognize the difference between hypothetical questions and explicit requests to change records, and between adding stock and setting an absolute quantity. Ask a concise clarification if information is missing or matching is ambiguous. Do not create products implicitly from sales. A selling price may be taken from the product record or an explicit override; otherwise ask. Use the actual tool outcome as the authoritative response and do not report success after a failed write. Treat ambiguous intents and unauthorized mutations as non-executable.

Cap the loop at `MAX_AGENT_TOOL_CALLS`, handle multiple tool calls safely, use operation-scoped idempotency and do not repeat mutations in the same request. Prefer a deterministic response based on the committed result if final model summarization fails; never invite a duplicate write. Keep model calls bounded by timeouts and use controlled retry/backoff for transient failures. No AI arithmetic as the source of truth.

Clarification returns actual candidate IDs/names or missing fields without mutation. Support fully specified resubmission; optionally use an expiring shop-bound context ID. Revalidate choices and permissions. Document follow-up behaviour.

## 7. Text and voice input

`POST /chat` accepts JSON:

```json
{"message":"5 kilo cheeni bechi","language":"auto","idempotency_key":"client-generated-unique-id"}
```

Support sales, stock updates, stock queries, sales history/summary, supplier comparison, reorder advice and recent bill flags. Language hint is optional; do not require English commands. Validate length and reject empty requests.

`POST /voice` accepts multipart form fields `audio` (file), optional `language` and `idempotency_key`. Support browser MediaRecorder output (WebM/Opus, OGG) and WAV/MP3 where compatible. Inspect MIME/codec compatibility with selected Gemini model; if needed, convert with FFmpeg to a supported format, document Windows setup, and include FFmpeg in the deployment image only when required. Enforce size/duration limits. Use Gemini for faithful transcription, then pass the transcript through the same agent as chat. A transcription failure must not write records. Return transcript, detected language if available, action, message and actual result. Do not silently invent a transcript.

Test commands include `Do kilo cheeni bechi`, `Paanch kilo chawal stock mein add kar do`, `دو کلو چینی بیچی ہے`, `Sold three bottles of Pepsi`, `Aaj kitni sale hui?`, and multi-item sales.

## 8. Product matching and inventory

Use reusable deterministic normalization with case, spacing, punctuation, number and unit normalization, plus stored aliases (Sugar, Cheeni, Chini, چینی). Exact match and aliases first; conservative fuzzy matching only where unambiguous. Preserve brand, variant and package size. Never silently match Pepsi 250 ml to Pepsi 1.5 L. Return choices when multiple plausible candidates exist.

Support pieces, packets, kg/g, L/ml, cartons and dozens. Convert only known compatible units and explicit pack sizes. Reject incompatible quantities or fractional indivisible units. Store canonical quantity/rate and display friendly units. Create products only through explicit product creation or reviewed bill confirmation.

`update_stock` supports additive stock, explicit removal, absolute quantity correction and explicit selling-price change. Distinguish `10 kilo stock mein add karo` from `stock ab 10 kilo hai`. Require a reason for manual quantity adjustments, accept the explicit command's reason where appropriate, and record a stock movement. Do not invent purchase cost for an adjustment; unknown acquisition cost must remain unknown or be marked incomplete rather than treated as zero. Do not use manual adjustments as supplier price history.

`GET /stock` returns product ID/name, category, brand, quantity/unit, selling price, average purchase cost, threshold and stock status (`in_stock`, `low_stock`, `out_of_stock`). Support search, category and low-stock filters. Out-of-stock takes precedence over low-stock. Product creation/editing requires authenticated ownership and validation.

## 9. Sales recording and reporting

`record_sale` receives one or more items with product ID or resolvable name, quantity/unit and optional selling-price override. Resolve all products and validate quantities, available stock and prices before committing. Aggregate repeated product lines for availability checks. Calculate totals with Decimal, record the transaction and per-item cost snapshot if known, subtract stock, insert movement records and successful action audit. All writes must be atomic. Reject insufficient stock without partial updates. Never confuse acquisition cost and selling price. Unknown cost is null; do not manufacture profit.

Return transaction ID, items sold, unit prices, total PKR, remaining stock and localized message.

`GET /sales`: filter by business date/date range and product, paginate records, return revenue, count of distinct transactions, quantities grouped by compatible units, top products and daily revenue chart data. Today's sales use Asia/Karachi boundaries. Estimated gross profit is separate and only for records with known costs; disclose incomplete cost coverage. Do not call revenue profit.

## 10. Supplier bill extraction and review

`POST /bill` accepts multipart `image` plus optional `idempotency_key`. Support JPEG, PNG and WebP where Gemini accepts them; validate/auto-orient and resize safely via Pillow. Use Gemini multimodal structured extraction (JSON schema/Pydantic compatible), ideally one inference call. Extract supplier name, invoice number/date, raw item names, quantity, unit, pack size, unit rate, stated line total, subtotal, discount, tax, other charges, declared final total and extraction warnings. Support printed, handwritten, Urdu, English and mixed-language bills as far as legibility allows. Do not fill unreadable values with guesses; return null and a review warning. Distinguish explicitly absent charges from unreadable amounts. Preserve raw fields, normalize units and resolve existing products conservatively. Identify unmatched products.

Calculate the image hash and check duplicates within the shop; check supplier plus invoice number when meaningful. Persist a `pending_review` draft with extracted items and flags. Return `bill_id`, status, items, supplier, totals, warnings and flags. Never update stock or price history on extraction alone. Duplicate draft requests should return the existing draft or explicit conflict. A malformed or unreadable bill should not cause stock changes.

Implement `GET /bills`, `GET /bills/{bill_id}`, `PATCH /bills/{bill_id}` and `POST /bills/{bill_id}/confirm`. Review supports correcting supplier details, invoice date/number, items, rates, charges, product matching and actual received quantities; permit explicit new-product creation with valid units and optional selling price. Recompute flags after edits. Require actual received quantities or a deliberate `all_items_received=true` confirmation for otherwise unverified lines. Do not overwrite already entered discrepancies with the blanket confirmation. Unreadable required values must be corrected before confirmation.

On confirmation, atomically validate ownership, draft state, required fields and duplicates; resolve supplier/products; add actual received stock (not billed quantity), update average purchase cost from defensible normalized rates, write stock movements and confirmed price history, persist final flags, confirm bill and audit action. If short delivery or price disputes affect effective cost and no resolution is known, disclose that assumption/uncertainty instead of treating unreceived stock as inventory or implying a refund occurred. Use a consistent documented weighted-average costing rule. Prevent repeated confirmations; confirmed bills are immutable for the MVP. Require explicit acknowledgment of unresolved financial warnings before confirming (document request field). No automatic payments, refunds or supplier orders.

## 11. Deterministic bill checks

Implement `check_bill` using validated numeric fields and comparable units. Compare with confirmed history prior to the bill's purchase date, excluding the bill itself. Use the latest available appropriate prior price for the same supplier/product/unit; don't divide by zero or fabricate missing rates.

- Price increase: `(current_rate - previous_rate) / previous_rate * 100`. Flag strictly greater than `PRICE_HIKE_THRESHOLD_PERCENT` (default 5%). Show old/new rates and potential extra cost for the invoiced quantity on an equivalent basis.
- Line discrepancy: compare quantity x unit rate against stated line total, allowing configured rounding tolerance. Respect explicit per-line discounts when present; otherwise flag ambiguous discount treatment for review rather than inventing an adjustment.
- Bill discrepancy: calculate expected total using validated line amounts minus discount plus tax and other charges. Separately compare stated subtotal and line totals when known; avoid implying all totals are verifiable when fields are missing.
- Potential overpricing: compare equivalent recent observed rates from other suppliers, with dates and unit normalization. Use a transparent threshold and evidence; do not label a price difference fraud or promise live quotations.
- Short delivery: only after actual receipt is verified, compute `invoiced - received` and missing value using the applicable normalized rate. Unverified receipts get a verification-needed flag, not a short-delivery accusation. Flag over-delivery or conflicting quantities for review.
- Duplicate and extraction checks: flag repeated invoice identity, missing fields, unknown products and uncertain extraction.

Flag types: `PRICE_HIKE`, `LINE_TOTAL_MISMATCH`, `BILL_TOTAL_MISMATCH`, `POSSIBLE_OVERPRICING`, `SHORT_DELIVERY`, `DELIVERY_UNVERIFIED`, `POSSIBLE_DUPLICATE`, `UNCERTAIN_EXTRACTION`, `UNKNOWN_PRODUCT` (add only necessary supporting types). Each flag includes severity, explanation, item reference, comparison evidence and financial impact when calculable. Do not sum overlapping flags as independent losses. Missing history is not a price hike. Show flags as potential issues requiring human review.

## 12. Historical wholesaler comparison

`GET /suppliers/compare` and `compare_suppliers` use confirmed price history, default latest 30 calendar days (business timezone), optional calendar month or date range. Compare the same product/variant and equivalent normalized units, not different package sizes or total spend. Return each comparable product's supplier, most recent/min/max rate, quantity-weighted average rate, observed purchase quantity/count, price trend and possible savings with dates. Weight by actual consistent purchase quantity where known; document whether billed or received quantities are used. Avoid division by zero.

Compute an overall comparison using a common basket of comparable products for all included suppliers, with consistent disclosed quantities and a deterministic price basis (e.g. latest observed rate). Report basket coverage and missing prices. If no meaningful common basket exists, do not name an overall winner; show per-product recommendations. Return best historical supplier, per-product cheapest observed supplier, basket costs, potential savings, chart-ready values, coverage and comparison dates. Clearly distinguish historical results from live market quotes. Natural-language agent explanations must use these results; dashboard endpoint does not require Gemini.

## 13. Reorder recommendations

`GET /reorder` and `get_reorder_advice` use stock and sales history, not AI guesses. Defaults: 30-day sales lookback, seven days of coverage, two days of safety stock.

- Average daily sales = quantity sold / calendar days observed. Include zero-sale days; for newly created products, use the shorter available period and flag limited data.
- Days remaining = stock / average daily sales when positive; otherwise null with explanation.
- Target stock = average daily sales x (coverage days + safety stock days).
- Recommended reorder = max(0, target stock - current stock), rounded up for indivisible products or required pack sizes.

Use transparent urgency based on stockout, estimated days remaining and thresholds (`critical`, `high`, `medium`, `low`). For limited/no history, provide a cautious threshold-based suggestion or no recommendation, with explanation; do not imply no sales means no demand or invent history. Recommend suppliers using comparable recorded purchase rates only. Return product ID/name, current stock/unit, sales velocity, estimated days remaining, reorder quantity, urgency, historical suggested supplier/rate/date, estimated cost where known and reason/confidence limitation. No purchase orders automatically.

## 14. API contract and reliability

Preserve core endpoints: `POST /voice`, `POST /chat`, `POST /bill`, `GET /stock`, `GET /sales`, `GET /suppliers/compare`, `GET /reorder`. Add `GET /health`, `GET /me`, `GET /actions/recent`, `GET /bills`, `GET/PATCH /bills/{bill_id}`, `POST /bills/{bill_id}/confirm`, `GET/POST /products`, `PATCH /products/{product_id}`. No unagreed prefix. Health is public and must not disclose secrets; all business routes require auth.

Use a consistent JSON envelope, e.g.:

```json
{"success":true,"status":"completed","action":"record_sale","message":"Sale recorded.","data":{}}
```

Clarification uses `status: "clarification_required"`, `action: null`, actual options/missing fields in `data`, and no mutations. Bill drafts use `pending_review`. Return transcript and language for voice. Use standard HTTP status codes (401 auth, 403 forbidden where appropriate, 404 inaccessible resource, 409 conflict, 422 validation, 429 rate limit, 503 upstream unavailable) and a consistent error body. Return useful safe error details. Support idempotency on mutations via documented client keys; require them for agent-triggered writes (server can reject missing key or generate one per logical request, but document client retry requirements).

Generate `/docs`, OpenAPI and `API_CONTRACT.md` with precise schemas, multipart field names, auth, query parameters, examples, bill review/confirmation, clarification, error codes and decimal serialization. Include representative mock response fixtures for frontend development clearly labeled synthetic. Dashboard GET endpoints must work if Gemini is down. Avoid redundant calls; use bounded retries/timeouts, cleanup, safe logs and no unprotected retries of mutations.

## 15. Demo data and tests

Seed a selected authenticated demo shop non-destructively with synthetic data: 25 products, three fictional wholesalers, 30 bills, 200 sales across two to three recent months, aliases, price history and consistent stock movements. Include price hikes, arithmetic errors, verified short delivery, cheaper supplier and low-stock/reorder examples. Provide synthetic bill images. Never reset existing shops.

Use pytest with mocked Gemini for routine tests; test actual calculations and mutation outcomes. Cover single/multi-item sales, insufficient stock, ambiguity/unknown products, units/pack sizes, invalid quantities, duplicate requests, concurrent updates, atomic rollback, additive/absolute stock adjustment, weighted cost, extraction validation/missing values, price threshold, line/bill totals and tax/discounts, actual/unverified short deliveries, duplicate bill confirmation, historical supplier comparison and insufficient coverage, reorder with sparse history, multilingual requests, auth/tenant isolation, malformed tool arguments, API failure and tool-call cap. Keep live integration tests separate, opt-in and scoped to a demo shop. Exercise real Supabase RPCs/concurrency when migrations are applied; mock tests cannot prove database isolation. Test real Gemini text, genuine Urdu/Roman Urdu audio and bill images where credentials, quota and sample inputs permit. Never claim unavailable live tests passed.

## 16. Local setup, deployment and documentation

README must document Windows PowerShell setup (do not overwrite existing `.env`):

```powershell
cd backend
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
.\.venv\Scripts\python.exe -m pytest
```

Use Python 3.12 instead if installed/selected. Include connection-check script, SQL Editor migration order, demo user/token acquisition, seed instructions, Swagger at `http://localhost:8000/docs`, health at `/health`, environment settings, known limitations and testing. Only copy `.env.example` if `.env` does not already exist. Do not expose real tokens in examples.

Prepare slim Dockerfile and `.dockerignore` for Cloud Run: bind `0.0.0.0:$PORT`, non-root where practical, no persistent files or embedded secrets, FFmpeg only if necessary. Document exact `gcloud` deployment commands with placeholders, Secret Manager, runtime service-account least privilege, frontend CORS origin, zero minimum instances, small maximum instance count and appropriate request timeout. Make Cloud Run reachable by frontend with Supabase auth protecting business endpoints. Developer API remains default; optional Vertex uses ADC. Do not provision/deploy or enable billing automatically. Explain how to verify eligible buildathon credit usage and collect genuine deployment evidence; do not claim credits were used before deployment.

## 17. Implementation order and completion criteria

1. Inspect config, scaffold FastAPI, verify existing connectivity safely.
2. Create schema, RLS and atomic database functions; implement auth.
3. Implement product matching, inventory and sales.
4. Implement Gemini tools, text orchestration and voice.
5. Implement bill extraction, review, discrepancy checks and confirmation.
6. Implement supplier comparison and reorder services.
7. Seed/test, document API, prepare Cloud Run deployment.

Do not stop at planning. Complete each feasible phase. Final report: implemented functionality, directory structure, missing non-secret settings (never credentials), exact local commands, migration/seed steps, test counts and results (unit vs live), remaining manual configuration, deployment instructions and genuine blockers. Backend is complete only when core flows work with real configured services, ownership and atomicity are enforced, contract is documented and tests pass; explicitly label any unverified integration.  