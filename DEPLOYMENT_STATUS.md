# SmartShop deployment and integration status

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

Updated 2026-12-04 00:16 PKT.

**Backend deployed and verified. Integrated frontend builds and passes local browser workflows against that backend. Manual Git publication and the subsequent Vercel deployment remain with the user.**

## Actual URLs and repository

- Cloud Run: <https://smart-shop-backend-658293569276.asia-south1.run.app>
- Swagger: <https://smart-shop-backend-658293569276.asia-south1.run.app/docs>
- Existing Vercel frontend: <https://smartshop-livid.vercel.app/>, still the previous revision until manual publication.
- GitHub: <https://github.com/maheenshah12/gdg-buildathon-smart-shop>.
- Integrated checkout: `D:\gdg-buildathon-smart-shop-integrated`; local branch `backend-integration`.
- Default/only remote branch observed: `main`. Existing HEAD remains `14a917e5c5d6ca8d8ecf3a0d6eff00518a592b4e`.
- Original backend, environment, virtual environment and private test artifacts remain at `D:\gdg-buildathon-smart-shop\backend`.

## Verified Google Cloud resources

| Setting | Actual value |
|---|---|
| Project | `smart-shop-buildathon` |
| Region/service | `asia-south1` / `smart-shop-backend` |
| Serving revision | `smart-shop-backend-00002-cfj`; 100% traffic |
| CPU/memory | 1 vCPU / 512 MiB |
| Billing/scaling | Request-based; min 0, max 2, concurrency 2 |
| Request timeout | 120 seconds |
| Frontend CORS origin | `https://smartshop-livid.vercel.app` |
| AI | Gemini Developer API, `gemini-3.5-flash-lite` |
| Runtime identity | `smartshop-runtime@smart-shop-buildathon.iam.gserviceaccount.com` |
| Build identity | `smartshop-build@smart-shop-buildathon.iam.gserviceaccount.com` |
| Current build | `c29b3275-7acf-4aa4-b44f-68e0840f6bac` — SUCCESS |
| Previous build | `d061f57b-2cc7-4c54-9e1d-c93ea1d4f693` — SUCCESS |
| Image digest | `sha256:1e281db4830ab307c8860c8b94aae45528531285525fe94aeb73245c35fb6648` |
| Artifact Registry | Regional `cloud-run-source-deploy`; observed total 459.837 MB |

Four Secret Manager values are pinned to version 1: `smartshop-gemini-key`, `smartshop-supabase-secret`, `smartshop-supabase-publishable`, `smartshop-supabase-url`. Values were uploaded through stdin, never placed in source or displayed commands. Runtime access is granted per secret; the separate build account has `roles/run.builder`, with no application-secret grant. No service-account JSON keys were created.

Only deployment APIs were enabled: Cloud Run, Cloud Build, Artifact Registry, Secret Manager and IAM; pre-existing APIs were preserved. Google Cloud CLI 594.0.1 was installed on D: from Google's checksum-verified archive. The authenticated account's Owner access and the existing, open **GDP Event Credit: Devfest buildathon** billing association were verified. No project, billing account, personal payment method or unrelated infrastructure was created.

## Deployed backend checks and fixes

All **25 final actual Cloud Run checks passed**, using existing Supabase Auth, hosted PostgreSQL and Gemini; no dependency overrides or mock AI responses. Coverage includes health, Swagger/OpenAPI equality, valid auth, missing/invalid auth rejection, exact allowed/forbidden CORS, stock/sales/products/account/bills/actions, supplier comparison, reorder, English/Roman Urdu/Urdu text, three genuine read-only Urdu recordings and image extraction.

Representative measured times: health first/warm probes 1.111/0.476 seconds; authenticated reads 1.047–2.289 seconds; text 17.243–27.885 seconds; genuine voice 30.105–38.466 seconds; synthetic bill extraction 14.821 seconds. First-versus-warm probes do not independently establish a cold-start benchmark. No production-load certification is claimed.

The first deployment exposed a platform 401: Cloud Run tried to verify a Supabase bearer token as platform credentials. Disabled the Invoker IAM check for this public service; FastAPI's Supabase authentication still rejects invalid/missing tokens. A malformed read-tool call also exposed loss of a voice transcript on clarification. One bounded read-only correction and transcript retention were implemented; mutation transitions during correction remain blocked. Four new regressions failed before the fix, then passed. The corrective second build serves revision `smart-shop-backend-00002-cfj`. Resource limits were unchanged.

Actual source-upload contents were inspected. The Dockerfile build binds `0.0.0.0:$PORT`, runs non-root, includes FFmpeg/ffprobe, cleans temporary media and uses no persistent local storage. The runtime source is compared against the actual Cloud Build archive in `backend/DEPLOYED_SOURCE_MANIFEST.json`.

## Frontend integration and verification

Existing layout, navigation, colors, responsive components and language/RTL support were retained. Production paths now use typed backend responses through a shared authenticated client. Money stays as decimal strings; displayed financial subtotals use exact decimal arithmetic. Dashboard actions and counts are actual records. Seeded sales retain synthetic provenance.

Text/voice requests preserve logical retry keys and expose transcripts, real tool results and clarification choices. Microphone capture selects supported WebM/OGG formats and bounds duration. The local development proxy allows slow multimodal requests while production CORS remains limited to the Vercel origin. Bill images use the `image` field; review preserves unknown amounts/receipts, strips computed fields, enforces versions and warning acknowledgment, and confirms only deliberate verified receipts.

The old Vercel build points to Supabase project `bgpsqntapnosbdurrgca`, while the verified backend uses `iydbuqrreozrgxlutnnr`. Public production configuration now pairs the default Cloud Run backend with the verified project. No new Vercel variables are required. Alternate-backend public overrides remain supported; stale HTTP/localhost production backend overrides are ignored. Old-project accounts/data were not migrated or modified.

| Verification | Result and provenance |
|---|---|
| Production Next.js build | Passed, all 11 generated pages; includes TypeScript validation |
| Standalone TypeScript / ESLint | Passed; lint clean |
| Frontend deterministic tests | 8 passed; financial precision, unknown costs, review payloads and warning acknowledgment |
| Integrated backend regression run | 93 passed: 78 routine/mock/media/config and 15 real isolated local PostgreSQL; 15 seed/live cases deselected |
| Deployed backend smoke run | 25 passed; real Cloud Run, Gemini and hosted Supabase |
| Browser workflows | 26 checks passed across three runs, including real reads, writes and isolation |

Browser coverage: protected routing, password login, persistence, inventory search, all live data views, text tools, browser MediaRecorder upload using the user's Urdu recording as a virtual microphone, image upload/review handoff, confirmation gates, actual receipt/sale/adjustment, same-key replays, account switching, logout, mobile stock/bill layouts, signup client validation and an actual browser CORS fetch from the Vercel origin. One connection failure was intentionally mocked to validate key retention; the retry used the real service. A physical microphone/permission prompt and new-user email delivery were not tested. The initial browser run reported no page errors or direct Supabase business writes.

The existing dependency versions were retained. Non-blocking upstream warnings: Starlette's HTTPX test-client deprecation and Node's module-type warning when directly loading TypeScript in the small test runner. Historical earlier six live Gemini cases remain separate evidence; they were not counted as newly rerun tests.

## Intentional synthetic test records

Cloud smoke extraction saved one pending-review draft and changed no stock or sales. Browser review then mapped that same draft to an existing supplier/product, entered 1 kg received against 2 kg billed, and deliberately set a PKR 10 total mismatch. Backend checks verified a 1 kg short delivery, PKR 125 missing value, and the historical price threshold. After explicit physical/financial acknowledgment, confirmation added exactly 1 kg sugar and retained cost uncertainty.

A single 0.25 kg sugar sale recorded PKR 45, and a Roman Urdu adjustment added 1 kg rice. Final demo sugar is `0.7500` kg and rice `17.0000` kg. Confirmation/sale replays made no additional changes; all unrelated product quantities were unchanged. No migrations, seed scripts, resets, deletions or additional hosted Auth accounts were executed/created. Existing demo and isolation accounts were reused.

## Git and credential audit

No staging, commits, pushes, merges, rebases, PR creation or identity changes were performed. No AI author/co-author/contributor metadata, custom hooks or commit templates were added. Git history remains intact. The final read-only findings and file categories are in `REPOSITORY_AUDIT.json`.

Private environments, account/token files, recordings, local cloud credentials and virtual environments were excluded from integration. Environment examples contain placeholders. Public frontend configuration contains the verified Supabase URL/publishable key and API URL only. Upload/build contexts exclude all private/local data. The original `.env` remained byte-for-byte unchanged during deployment. Actual known credentials, common secret patterns, tracked/untracked source, existing history and ignore rules are checked without staging.

## Remaining manual publication and configuration

1. Review the checkout and run the exact commands in `MANUAL_PUBLISHING.md` under your own existing Git identity. You stage, commit, push and create/merge any PR yourself.
2. The Vercel project owner verifies its production branch/root directory and deployment of your published SHA. No new Vercel deployment has been initiated by this task. Full production frontend E2E follows that deployment.
3. In the verified Supabase project, check Authentication URL Configuration: Site URL `https://smartshop-livid.vercel.app`, production redirect `https://smartshop-livid.vercel.app/`, optional local root redirects. Signup's implemented callback is the existing root `/`. Dashboard settings and email delivery were not read/changed/tested.
4. Broader physical-microphone/browser/dialect/noise testing, quota behavior, load capacity and long-term availability remain outside this bounded verification.

## Cost and expiry

User-supplied credit: USD 5, expires **2026-12-04 08:50 PKT**. The billing association was verified, but remaining credit/expiry and actual billed cost were not independently read from Billing Reports. Serving limits are not a hard spending cap. Two builds, artifact storage, source objects, secrets, logs and service/model usage must be monitored; persistent resources can remain chargeable after expiry. No automatic cleanup or suspension was configured. `MANUAL_PUBLISHING.md` contains an optional manual `--scaling=0` suspension command and monitoring instructions. No personal billing or billing-account switch occurred.

## Submission screenshot checklist

- Cloud Run Ready service, public URL, region and serving revision; CPU/memory/scaling panel.
- Successful Cloud Build entries and image digest; actual Artifact Registry/resource usage.
- Connected dashboard with actual records and explicit synthetic demo banner.
- Urdu transcript and actual stock/sales/supplier response.
- Reviewed invoice, price/total warnings, verified short receipt and confirmed inventory effect.
- Historical supplier comparison and deterministic reorder advice.

Local Chrome dashboard captures are retained privately under the original backend `.local` directory, with the account label masked. They show the local integrated frontend against real Cloud Run, not a newly deployed Vercel revision. Capture final production screenshots after your manual publication. Do not show credentials, token files or unredacted authentication screens.

Final read-only session/layout checks also passed: a simulated persisted-expiry timestamp triggered an actual Supabase token refresh and authenticated stock read (both HTTP 200); Urdu RTL layout passed at 390?844. This did not use a physically expired JWT or change business records. The final credential scan covered 296 runtime log entries and found no configured credentials. Event credit expiry is today, December 4, at 08:50 PKT.

</details>
