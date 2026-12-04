# SmartShop backend verification report

## Final public verification (2026-12-04)

- Application: https://smartshop-livid.vercel.app/
- Backend: https://smart-shop-backend-us.onrender.com (Render, Oregon, free tier)
- API documentation: https://smart-shop-backend-us.onrender.com/docs
- Repository: https://github.com/maheenshah12/gdg-buildathon-smart-shop

All 17 final public browser checks passed using the actual application, Gemini API and Supabase. They cover demo login, dashboard, inventory aliases, sales, supplier comparison, reorder advice, genuine Gemini text, genuine Urdu audio through the browser recorder, supplier bill extraction, bearer authentication, Oregon-only backend requests and data preservation. These are live integration checks, separate from the earlier deterministic or mocked test suites.

The Urdu question was transcribed as "چینی کا کتنا سٹاک باقی ہے؟" and executed as a stock lookup. Text and voice returned the existing 1.75 kg Sugar balance. Bill extraction saved one pending-review draft; it was not confirmed. Inventory, sales and all existing bills were preserved. An initial report-page read returned a transient 503; reopening the route succeeded. No product code change was needed.

The video uses current public dashboard/text footage alongside clearly labeled earlier local recordings of the genuine bill confirmation and Urdu sale. Its architecture names Render Oregon. Historical Google Cloud deployment and event-credit records remain retained below. The previous Singapore AI availability limitation is resolved for the Oregon deployment.

Private browser evidence and video artifacts are excluded from Git. No credentials belong in this report or the public repository.

<details>
<summary>Historical Google Cloud deployment and earlier verification records</summary>

These dated records describe the original Cloud Run deployment and earlier test runs. They preserve resource, billing association and event-credit evidence; the current backend is the Oregon service listed above.

Updated 2026-12-03, Asia/Karachi. **Backend deployed to Google Cloud Run and all 25 final deployed smoke checks passed.** Frontend integration and local browser verification passed in `D:\gdg-buildathon-smart-shop-integrated`. No migrations, hosted seed scripts, inventory resets or data deletions were performed.

## Authorized deployment verification (2026-12-03)

- Backend: <https://smart-shop-backend-658293569276.asia-south1.run.app>; Swagger: `/docs`.
- Project `smart-shop-buildathon`, region `asia-south1`, service `smart-shop-backend`, revision `smart-shop-backend-00002-cfj`, 100% traffic.
- Actual configuration: 1 vCPU, 512 MiB, concurrency 2, zero minimum/two maximum instances, request-based billing, 120-second request timeout. Separate runtime/build accounts and four pinned Secret Manager versions. Two successful builds, including the corrective voice fix. Actual resources/digest: `CLOUD_RESOURCE_EVIDENCE.json`.
- **25 actual deployed checks passed**: health, OpenAPI/Swagger, missing/invalid/valid Supabase auth, allowed/forbidden CORS, eight authenticated reads, three-language text, three genuine read-only Urdu recordings, actual synthetic bill image extraction, and unchanged stock/sales snapshots. `PRODUCTION_VERIFICATION.json` records individual latencies. Text: 17.243?27.885 s; genuine voice: 30.105?38.466 s; image: 14.821 s. First/warm health probes: 1.111/0.476 s, without independently attributing a cold start.
- The three final cloud transcripts are in Urdu and semantically match the supplied stock/sales/supplier questions. Full responses/transcripts remain private in `.local/production-smoke-private.json`.
- One deliberately labeled synthetic pending-review invoice was saved. No cloud smoke purchase was confirmed and no sale/stock change occurred during that run.
- Corrected platform rejection of Supabase bearer tokens by disabling Cloud Run Invoker IAM checking for this public service. FastAPI authentication remains required and was retested.
- Corrected malformed read-tool handling with one bounded, read-only correction; mutation transitions are blocked. Clarification responses retain recognized voice transcripts. Four new regressions failed before the fix, then passed. **93 selected non-live regressions passed** (78 routine/mock/media/config, 15 actual isolated local PostgreSQL; seed/live cases excluded), plus eight frontend financial/review tests. Hosted live results above are distinct from mocked tests.
- The original `.env` is byte-for-byte unchanged during deployment. No service-account keys were created. The initial runtime log scan found no configured credential values in 66 entries.

## Earlier pre-deployment verification (before the authorized deployment)

The five `.local/audio-tests/rec_*.ogg` files are genuine user recordings, approximately three seconds each, with OGG/Opus audio. Expected words/actions were supplied by the user in file order. Tests used the actual local `/voice` endpoint, Gemini and hosted Supabase, without mocks. Final transcripts preserve the intended words, quantities and intent, and use Urdu script. This is **5/5 semantic reference matches for these five samples**, not a general recognition-accuracy benchmark or independently measured word-error rate.

| Recording | Reference command | Actual tool and verified effect |
|---|---|---|
| rec_1 | Do kilo cheeni bechi hai | `record_sale`; correct sugar product, 2 kg deducted, one PKR 360 sale at stored PKR 180/kg |
| rec_2 | Paanch kilo chawal stock mein add karo | `update_stock`; correct rice product, exactly 5 kg added |
| rec_3 | Cheeni ka kitna stock baqi hai? | `get_stock`; returned actual sugar stock, no mutation |
| rec_4 | Aaj kitne ki sale hui hai? | `get_sales`; data matched the sales endpoint, no mutation |
| rec_5 | Sabse sasta wholesaler konsa hai? | `compare_suppliers`; data matched the supplier endpoint, no mutation |

Both mutation recordings passed same-key replay checks without extra stock changes or sales. A separate real Gemini permission-question regression also performed no write. Initial testing found paraphrasing of an imperative as a question, stock questions ending at `search_products`, and Devanagari output despite an Urdu hint. The transcription request now forwards the language hint, explicitly preserves verb/command/question wording, and supplies a system-level script instruction. Tool instructions require `get_stock` for stock questions and clarify that permission questions do not authorize mutation. All five final endpoint cases passed after those fixes.

The demo sugar began at zero. Each intentional sale test pass added only the necessary 2 kg as an audited synthetic test precondition. Across three intentional mutation passes: 6 kg added and 6 kg sold; rice increased by 15 kg (three requested 5 kg additions). Retries made no further changes. These labeled test operations remain recorded; nothing was reset or deleted, and no catalog products or accounts were created. Final sugar stock is zero; rice stock is 16 kg. Private transcripts/full responses are in `.local/audio-tests/voice_results_scriptfix.json`; public result metadata is in `URDU_AUDIO_VERIFICATION.json`.

Regression results for this follow-up:

- **89 passed** in the non-live regression run: 74 routine/mock-boundary/media/configuration cases and 15 actual local PostgreSQL cases. Seed tests were excluded; hosted seed/data workflows were not rerun.
- **6 live Gemini regression cases passed**, covering native tools, structured bill extraction, multilingual local PostgreSQL writes and hypothetical non-mutation; `.local/pytest-gemini-predeployment.xml` records this separate run. The transcription-only case was deselected because the five genuine endpoint cases provide broader coverage.
- The five genuine voice cases and permission-question check are separate actual endpoint tests, not mocked pytest results.
- Production startup and allowed/forbidden CORS preflight tests passed. Authenticated local dashboard reads returned 200; unauthenticated reads returned 401. Running OpenAPI still matches the contract/export.
- `pip check` passed. All **58 pinned dependencies** resolved/downloaded as Python 3.12 Linux x86-64 wheels, including compiled packages. This validates wheel availability, not container runtime.

The initial local regression attempt found the retained PostgreSQL test cluster stopped. It was restarted without migrations, then the selected suite passed. The final non-live run has one upstream Starlette test-client deprecation warning. JUnit evidence is retained in `.local/pytest-predeployment-final.xml` and `.local/pytest-gemini-predeployment.xml`.

The verified `GEMINI_MODEL=gemini-3.5-flash-lite` is now in `backend/.env` as requested. All pre-existing credential values and other settings were preserved. Production startup now rejects missing essential configuration and local/HTTP/wildcard/path-bearing CORS origins. The Dockerfile uses Python 3.12 on Debian Bookworm, FFmpeg, a non-root user and `0.0.0.0:$PORT` with signal forwarding. Build contexts allow only runtime inputs; recordings, credentials, tests, SQL and reports are excluded.

Ten sensitive-path Git ignore checks passed using actual `git check-ignore` in an isolated ignored fixture. `.env.example` and application source remain includable. No credential copies were found in source/docs. The project root has no `.git`, so there is no project index/history to attest; exclusion rules were verified, not a nonexistent tracking state. `.gcloudignore` excludes local data and keeps the required build inputs. Evidence: `PREDEPLOYMENT_VERIFICATION.json`.

No Docker engine was available and Google Cloud CLI was absent. The image was reviewed but not built/run; no cloud resource was provisioned. Exact approval-gated setup, secret, identity, CORS, deployment and smoke commands are in `DEPLOYMENT.md`. Initial reviewed capacity is 1 CPU, 1 GiB, concurrency 2, zero minimum and two maximum instances; it remains untested under production load.

## Implementation

All seven core paths and ten supporting operations are implemented (17 operations across 15 paths). Supabase verifies user tokens; ownership is derived server-side. Sales, stock corrections and reviewed bill confirmations use atomic PostgreSQL RPCs with stock locks, ownership checks, idempotency receipts and audit records. Arithmetic uses Decimal/NUMERIC, JSON decimal strings, PKR and Asia/Karachi dates.

The actual Google Gen AI SDK handles native tool selection, multilingual interpretation, audio transcription and structured bill extraction. Runtime has no placeholder AI responses or simulated persistence. `GEMINI_MODEL=gemini-3.5-flash-lite` was discovered through the configured account and tested for all required modalities. Google lists a free tier on its [pricing page](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite). Google AI Plus was not treated as API quota or Cloud credit entitlement.

Bills remain drafts until corrected, receipt-verified and confirmed. Confirmation adds actual receipts and requires financial-warning acknowledgment. Deterministic checks cover price hikes, arithmetic, historical alternatives and verified short deliveries. Supplier comparisons disclose common-basket coverage; reorder uses calendar-day sales and explicit coverage/safety days.

Code is organized in `app/agents`, `app/routes`, `app/schemas`, `app/services`, `app/utils`, `supabase/migrations`, `scripts` and `tests`. `API_CONTRACT.md` and generated `openapi.json` cover authentication, all operations, multipart names, request/response schemas, errors, retry keys and bill lifecycle. Explicit response models were added for health, account context, audit history, bill listing and confirmation during the contract review. The running server's OpenAPI matches the generated file.

## Earlier complete suite (2026-12-02)

The earlier complete suite had **90 passing cases and one skipped case**. At that time genuine Urdu speech was unavailable. That verification gap is now closed by the five actual endpoint cases above. The earlier counts below are historical, not a claim that every hosted scenario was rerun during this follow-up.

| Category | Passed | Dependencies exercised |
|---|---:|---|
| Routine calculations, API, agent and media | 61 | Deterministic logic and real media decoding; mocked Gemini/database boundaries where stated |
| Isolated local PostgreSQL | 16 | Real transactions, locking, rollback, constraints and local RLS; local auth stubs and mocked extraction in the HTTP bill case |
| Live Gemini | 6 | Actual function calling/image extraction; multilingual writes use real local PostgreSQL |
| Hosted Supabase integrity | 1 | Actual Auth/PostgREST/RPC; concurrent oversell rejection, rollback and idempotency |
| Hosted complete workflows | 6 | Actual local HTTP API, hosted Supabase and Gemini; no dependency overrides or mocks |

JUnit output: ignored `.local/pytest-release-check.xml`. Three upstream deprecation warnings concern Starlette's HTTPX test client and Supabase/PostgREST timeout/verify options. `pip check` and Python compilation passed.

An intermediate rerun encountered a transient Supabase transport error: bill review returned the documented safe HTTP 503; a concurrent read-only smoke check also saw one 503. The bill workflow and smoke check passed separately afterward. External availability is not guaranteed. Clients must retain the original idempotency key after an uncertain write response; no unprotected automatic write retry was added.

## Measured live outcomes

- **Seed:** 25 familiar shop products, three fictional wholesalers, 30 bills (27 confirmed, three review examples), 200 historical sales and 675 price observations. All seeded movements' previous/new quantities and final stock were checked for chronological consistency and nonnegative balance. Seed replay produced no duplicates. Prices are illustrative synthetic values, not verified market quotations.
- **Multilingual sales:** actual English, Roman Urdu and Urdu commands reduced a labeled product from 20 kg to 17, 15 and 13 kg. Three sales totaled PKR 1,120. Same-key retries left inventory unchanged. A hypothetical request caused no write.
- **Reorder:** 7 kg sold over one observed day gives velocity 7/day and a nine-day target of 63 kg. With 13 kg remaining, the actual and independently expected recommendation were both **50 kg**.
- **Image extraction and arithmetic:** Gemini extracted a synthetic PNG with 10 kg at PKR 125/kg. Upload left stock at 20 kg. Prior same-supplier rate 100 produced a **25% hike**. Declared total 1,300 versus calculated 1,250 produced a bill-total mismatch. Reviewing an incorrect line total also produced `LINE_TOTAL_MISMATCH` before correction.
- **Short receipt and confirmation:** eight received versus ten billed produced **2 kg missing, PKR 250 missing value**. Confirmation without warning acknowledgment was rejected. Acknowledged confirmation raised stock **20 to 28 kg**; replay stayed at 28. Blanket confirmation preserved the explicit short receipt. Unresolved financial uncertainty correctly left acquisition cost unknown.
- **Supplier comparison:** cheaper observed rate **90**, savings **35/unit** versus 125, received-weighted average **111.11** from `(10*100 + 8*125)/18`. Seed product rates were checked as 90/100/110 with savings 20/unit. Additional test suppliers cover disjoint products, so the combined shop correctly has no overall common-basket winner; per-product comparisons remain available.
- **Actual audio:** Windows TTS generated a labeled English WAV asking to show stock without changes. `/voice` decoded it, called real Gemini transcription/interpretation and returned `get_stock`; every quantity was unchanged. This proves the path for that synthetic sample, not genuine Urdu recognition accuracy.
- **Integrity:** concurrent hosted sales could not oversell. Failed multi-line sales rolled back fully. Same-key sales and repeated confirmations returned original results. Invalid hosted inserts failed with foreign-key `23503`, uniqueness `23505` and check `23514` codes; no invalid probe committed.
- **Isolation:** the other account could not read demo records or mutate its products. Wrong owner/shop RPC combinations and foreign bill lookups were rejected. All 12 tables were checked for owner visibility, tenant isolation, anonymous denial and denied authenticated direct writes. Retry receipts remained server-only. All three service RPC entry points denied ordinary authenticated/anonymous execution.
- **Reports and startup:** sales totals/counts matched independent raw-record sums even with a one-row page. Authenticated dashboard GETs returned 200 and unauthenticated requests 401. Health/Swagger worked. All 17 operations have contract entries and success schemas; the local OpenAPI export matches the server.

Safe evidence: `LIVE_WORKFLOW_EVIDENCE.json`, `LIVE_SCHEMA_VERIFICATION.json`, `LOCAL_API_VERIFICATION.json`. Workflow sections retain their latest successful observations. Tests append labeled `SYNTHETIC VERIFY` / `SYNTHETIC LIVE` records and never clean the hosted shop, so total counts exceed the baseline seed and report totals change between runs.

## Start locally and use the existing demo

The virtual environment and dependencies are installed. Only the requested non-secret model setting was added to `.env` in this follow-up; existing credentials and other values were preserved. Do not overwrite this file.

```powershell
cd D:\gdg-buildathon-smart-shop\backend
$env:GEMINI_MODEL = 'gemini-3.5-flash-lite'
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Swagger: <http://localhost:8000/docs>. Health: <http://localhost:8000/health>. A verified server was left running on port 8000; stop that instance before starting another on the same port.

Demo email/password: **`.local/demo_account.json`**. Separate tenant-test identity: **`.local/isolation_account.json`**. Credentials and tokens are excluded from Git, Docker and Cloud Build contexts. Refresh existing tokens without account creation:

```powershell
.\.venv\Scripts\python.exe -m scripts.create_demo_account --existing-only --include-isolation-account
.\.venv\Scripts\python.exe -m scripts.verify_local_api
.\.venv\Scripts\python.exe -m scripts.verify_live_schema
```

Use `.local/demo_access_token.txt` with Swagger's Authorize control. Never use a server secret as a bearer user token. `README.md` has exact full-suite commands and isolated PostgreSQL startup instructions. The backend itself uses hosted Supabase and does not require local PostgreSQL; that cluster is only for optional tests.

## Supplied SQL Editor catalog audit

The user supplied the output of `supabase/verify_schema_readonly.sql`. Read-only comparison against the existing local PostgreSQL reference matched all **12 tables, 30 indexes, 12 owner-read policies, four functions, 63 constraints and 95 grant entries**. All reported constraints are validated and every table has RLS enabled. Function bodies also match the migration source, with one harmless space before a comma in the seed function. The three entry-point functions grant execution to `service_role` and deny anonymous/authenticated execution. The internal `decimal_json` helper has no direct client/service-role grant and is invoked by the owner-executed transaction functions.

`rls_forced=false` matches the intended schema; it does not disable RLS for ordinary authenticated users. Privileged backend access still depends on the verified owner/shop enforcement already tested. The owner-read policy on `idempotency_keys` grants no access by itself: authenticated users have no SELECT privilege on that table.

Evidence is retained in `SCHEMA_CATALOG_AUDIT.json` and `supabase/schema_snapshot.user_supplied.json`. This closes the previously outstanding catalog comparison for the supplied categories. Provenance is user-supplied SQL Editor output, not a new direct connection to the hosted catalog. Column types/defaults/nullability are not included in this export; PostgreSQL 18-only NOT NULL constraint catalog rows were excluded from the local comparison. The prior REST-only report remains historical evidence. No migrations or database writes were performed, and the existing automated test results were not rerun for this documentation-only follow-up.

## Remaining integration and publication work

Backend deployment is verified for the documented smoke scenarios, not production-load certified. Frontend integration, final credential audit and handover results are tracked in `DEPLOYMENT_STATUS.md`. Git staging, commits, pushing and Vercel publication are reserved to the user. Live frontend production verification follows manual publication. Email-confirmation URL configuration may require Supabase dashboard access; broader dialect/noise accuracy, load tests, account quotas and credit coverage remain external limitations.

## Final frontend integration verification (2026-12-03)

The shared repository was cloned with history intact into `D:\gdg-buildathon-smart-shop-integrated`, local branch `backend-integration`. Backend sources and sanitized evidence were copied without private environments, recordings, cloud credentials or installed Python dependencies. Actual runtime source is compared to the deployed Cloud Build archive.

The existing frontend now uses authenticated canonical endpoints for dashboard, inventory, sales, suppliers, reorder, text, voice and reviewed bill confirmation. Public project configuration resolves the old Vercel/backend Supabase mismatch. Production Next.js build/TypeScript/lint passed; eight frontend deterministic regressions passed. The 93-case backend selection passed again from the integrated checkout. Fifteen browser read/session/voice/CORS checks and nine write/security/client-validation checks passed. The intentionally aborted transport test is mocked only at the failure boundary; its retry used the real service. Genuine Urdu audio was replayed through a virtual microphone and uploaded by browser MediaRecorder; no physical microphone claim is made.

Browser purchase confirmation added 1 kg received from a 2 kg synthetic invoice, preserving a deliberate PKR 10 total mismatch and PKR 125 verified short-delivery value. One 0.25 kg sale recorded PKR 45; one Roman Urdu adjustment added 1 kg rice. Final demo sugar is 0.7500 kg and rice 17.0000 kg. Same-key confirmation/sale replays changed nothing; all unrelated quantities were unchanged. No additional hosted Auth accounts, migrations, seeding, resets or deletions occurred.

Git staging, commits, pushes, PR creation and Vercel publication remain exclusively manual. The existing public Vercel frontend has not yet deployed these changes. Supabase new-user email confirmation configuration/delivery, physical microphone permissions, broad recognition accuracy and production load remain manual or unverified limits. Current evidence and exact manual commands are in the integrated root `DEPLOYMENT_STATUS.md`, `MANUAL_PUBLISHING.md`, `REPOSITORY_AUDIT.json` and `frontend/VERIFICATION.json`.

Final handover updated 2026-12-04, Asia/Karachi. Two additional read-only browser checks passed: actual Supabase refresh after a deliberately simulated persisted expiry, and Urdu RTL mobile layout. Total browser workflow checks are 26. No physically expired JWT or physical microphone test is claimed. The final runtime log scan covered 296 entries without configured credential values. Publication remains manual; the event credit expires today at 08:50 PKT.


## Presentation cleanup (2026-12-04)

Updated the existing demo shop in place: 41 natural product names, 13 supplier names and SmartShop General Store, with matching normalized names, ordinary categories and Urdu/Roman Urdu aliases. Denormalized display labels in 46 bills, 766 items and three warning messages were updated without changing business figures. Record IDs, ownership, relationships, stock, sales, price history, dates, invoice references, versions, audit history and retry receipts were preserved. The isolation shop and existing credentials are unchanged.

The frontend keeps its current design with one discreet localized notice. Repeated data badges and seeded-sale tags were removed; the activity feed uses current product names. Future seed runs apply the same presentation cleanup after the existing seed RPC. Historical migrations and runtime backend files were not changed, and no reseed, migration or Cloud Run redeployment occurred.

Verification: 100 selected backend tests passed (85 routine cases and 15 real isolated PostgreSQL cases; 15 opt-in/seed cases deselected), eight frontend tests passed, lint and production build/TypeScript passed, 15 actual deployed API checks passed, and 10 real Chrome checks passed. English, Urdu and Roman Urdu stock queries and genuine Urdu recordings 3–5 passed. Hosted live checks were read-only; sales/bill transaction behaviour was tested against isolated PostgreSQL. Final snapshots confirm business data and the isolation shop remained unchanged. Physical microphone and load testing were not repeated.

Details and exact manual publishing commands are in the root PRESENTATION_CLEANUP.md; sanitized results are in PRESENTATION_VERIFICATION.json. Private snapshots and screenshots remain ignored under .local. Frontend publication remains manual. No staging, commit, push, merge or author metadata was performed by this task.

</details>
