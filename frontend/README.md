# SmartShop Frontend

Mobile-first Next.js App Router frontend for Pakistani shopkeepers, with English, Roman Urdu and Urdu/RTL navigation. The existing emerald dashboard, sidebar, mobile navigation and visual identity are preserved.

The frontend is now connected to the actual deployed FastAPI backend. The public Vercel site receives these changes only after the user's manual Git publication and the existing Vercel project finishes deploying that revision.

## Stack

Next.js 16.5, React 19, TypeScript strict mode, Tailwind CSS v4, existing shadcn-style UI primitives, Lucide, Recharts, React Hook Form/Zod and Supabase Auth. Existing dependency versions and npm lockfile were retained.

## Run locally

```powershell
cd D:\gdg-buildathon-smart-shop-integrated\frontend
npm.cmd ci
npm.cmd run dev -- --hostname 127.0.0.1 --port 3000
```

Open <http://127.0.0.1:3000>. Node.js 24 was used for verification. `npm.cmd` avoids PowerShell script-policy restrictions.

Production settings in `src/lib/public-config.ts` use `https://smart-shop-backend-us.onrender.com` and the existing verified Supabase URL/publishable key. Production builds ignore `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, including stale HTTPS overrides from Vercel. No backend keys or new Vercel variables are needed.

Local development uses a same-origin rewrite, with a 130-second proxy timeout, and defaults to Render. Set `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000` before `npm.cmd run dev` to use a local backend. Matching public Supabase overrides remain available for an explicitly selected alternate development backend. Render's CORS allows the production Vercel origin; production browsers connect directly to Render.

Never put Gemini keys, Supabase secret/service-role keys, passwords or user tokens into frontend source/environment examples. Actual environment files and generated artifacts are ignored. Existing demo credentials remain privately in the original backend `.local` directory, outside this checkout.

## Routes and actual data

| Route | Function and backend |
|---|---|
| `/` | Actual daily revenue/counts, stock warnings, pending bills, completed actions and reorder reminders |
| `/login`, `/signup` | Supabase email/password Auth; persisted sessions, logout and client validation |
| `/assistant` | Multipart `audio` to `/voice`; JSON `/chat`; transcripts, tool results, clarification and retry-key retention |
| `/bills` | Multipart `image` to `/bill`; saved drafts, complete versioned review PATCH and explicit `/bills/{id}/confirm` |
| `/stock` | Actual `/stock` quantities, units, selling prices, alias/category search and low/out-of-stock filters |
| `/sales` | Actual `/sales` revenue, transaction ledger, a seven-day chart and a 90-day date-filtered history |
| `/suppliers` | Historical `/suppliers/compare`, latest observed comparable rates and common-basket coverage |
| `/reorder` | Deterministic `/reorder` quantities, urgency, coverage, limitations and known historical cost estimates |

Dashboard routes are protected by the existing AuthGuard. Every business request carries the current Supabase bearer token; the backend verifies it and derives the shop. Frontend code never writes directly to protected business tables.

API types follow [the canonical contract](../backend/API_CONTRACT.md) and deployed OpenAPI. Values used for financial requests remain decimal strings. Only charts use approximate numeric coordinates; financial subtotals use exact decimal summation.

## Important workflow behavior

- Recorded audio is explicitly sent by the user, bounded to 59 seconds and a supported WebM/Opus or OGG format. Failed requests retain the same clip/key; successful clips cannot be submitted again accidentally.
- Text retries preserve the logical command's key. No unprotected automatic mutation retries occur.
- Image extraction creates a review draft. Blank amounts/receipts remain unknown. Users correct fields, match existing products or deliberately create new ones, save/recompute checks, physically verify receipts and acknowledge financial warnings before confirmation.
- Review sends a complete editable document with its version, excluding computed fields. Confirmed bills are immutable; repeated confirmation does not add stock again.
- Supplier rates are historical observations. Unknown costs remain unknown; no revenue is labeled profit and no order/payment/refund is automatic.
- Active views use `liveAdapters.ts`. `previewAdapters.ts`, `previewData.ts` and their helpers remain separate development fixtures and are not imported by production views. The connected demo account banner explicitly identifies synthetic saved records.

## Verification

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

Production build/TypeScript/lint passed; all eight original deterministic frontend tests passed. Fifteen browser read/session/voice/CORS checks and nine write/security/client-validation checks passed against actual Cloud Run/Supabase/Gemini where applicable. One deliberately aborted network request tests key retention, and its successful retry uses the real backend. Signup validation did not create a new account or test email delivery. Urdu browser recording used a virtual microphone replay of the supplied genuine recording; physical microphone permissions are not claimed as tested.

`VERIFICATION.json` records results and intentional demo mutations. Full private browser evidence and account data are excluded from Git. The direct TypeScript test runner emits a non-blocking Node module-type warning; the production build is successful.

## Publication and manual configuration

See [deployment status](../DEPLOYMENT_STATUS.md) and [manual publishing](../MANUAL_PUBLISHING.md). All staging, commits, pushing and any PR creation/merge are reserved to the user. The Vercel owner verifies the deployed commit and production branch/root directory. No direct Vercel deployment was performed.

Signup redirects to the existing root `/` via `window.location.origin + '/'`. Check the verified Supabase project's Site URL and allowed root redirects as documented in the handover. New-user email delivery, broader browser/physical-microphone coverage and full production frontend E2E remain manual follow-up after publication.

Two additional read-only browser checks passed: real Supabase session refresh after a simulated stored-expiry timestamp, and Urdu RTL mobile layout. Total browser workflow checks: 26; no business mutations were performed by these additional checks.

## Render migration

The production backend changed from Cloud Run to Render after event credits expired. The visual design and business workflows are unchanged. Four configuration regressions cover stale HTTPS settings, localhost settings, the default Supabase pairing and explicit development overrides. Run the checks above before publication. Existing Cloud Run verification records are historical; final Vercel checks follow the owner's publication.
