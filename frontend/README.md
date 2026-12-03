# SmartShop Frontend

Mobile-first Next.js (App Router + TypeScript) frontend for **SmartShop**, an Urdu, Roman Urdu, and English AI business assistant for small shopkeepers in Pakistan.

> **Current Status:** Standalone UI build in **Demo Preview Mode** (`BACKEND_INTEGRATION_ENABLED = false`). All business data displayed in the dashboard is clearly labeled synthetic demo data, and all backend API integrations are prepared as `TODO(API_CONTRACT)` placeholders awaiting `backend/API_CONTRACT.md`.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript (strict)
- **Styling & UI:** Tailwind CSS v4, shadcn/ui-style primitives (`src/components/ui/`), Lucide React
- **Forms & Validation:** React Hook Form, Zod (`@hookform/resolvers`)
- **Charts:** Recharts (PKR-formatted bar charts)
- **Auth Client:** `@supabase/supabase-js` (browser client; public URL & publishable key only)
- **Localization & Domain Formatting:** English (`en`), Roman Urdu (`ur-Latn`), Urdu (`ur` with `dir="rtl"`), `PKR` currency, `Asia/Karachi` business dates

---

## Local Setup

Run commands inside `frontend/` (on Windows PowerShell, use `npm.cmd` if `npm.ps1` is blocked by execution policy):

```bash
cd frontend
npm.cmd install
cp .env.example .env.local
npm.cmd run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Quality & Build Scripts

```bash
npm.cmd run typecheck   # tsc --noEmit
npm.cmd run lint        # eslint .
npm.cmd run build       # next build (production build)
```

---

## Environment Variables

Copy `.env.example` to `.env.local` inside `frontend/`:

```env
# Supabase Authentication (Frontend uses ONLY the URL and publishable key; never secret/service-role keys)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=

# SmartShop Backend Base URL (no trailing slash, no extra API prefix)
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

**Security rules:**
- Never add `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, or any secret keys to `frontend/`.
- Never commit `.env` or `.env.local` (`.gitignore` ignores `.env` and `.env.*` except `.env.example`).
- When Supabase variables are missing, `/login` and `/signup` display a **Supabase setup required** notice and disable authentication submission rather than faking login success.

---

## Routes

| Route | Screen | Primary Purpose | Backend Endpoint Target |
|---|---|---|---|
| `/` | Home Overview | Welcome hero, PKR KPIs, quick actions, recent activity, alerts & reorder reminders | `GET /sales`, `GET /stock`, `GET /reorder` |
| `/login` | Login | Supabase email/password sign-in UI + missing-env notice | Supabase Auth |
| `/signup` | Sign Up | Shopkeeper registration UI (shop name, email, password) | Supabase Auth |
| `/assistant` | AI Assistant | Browser `MediaRecorder` voice capture/playback + text chat + Urdu/Roman Urdu command chips | `POST /voice`, `POST /chat` |
| `/bills` | Bills & Delivery | Bill image upload (drag/drop, browse, mobile camera), editable draft review, warning system, received-quantity check | `POST /bill` + confirmation endpoint (`TODO`) |
| `/stock` | Stock Inventory | Inventory list with categories, search/status filters, and low/out-of-stock badges | `GET /stock` |
| `/reorder` | Reorder Advice | Dedicated replenishment recommendations, urgency filters, and restocking explanations | `GET /reorder` |
| `/sales` | Sales History | PKR summary cards, 7-day Recharts bar chart, product breakdown, `Asia/Karachi` date filter | `GET /sales` |
| `/suppliers` | Suppliers Compare | Monthly historical wholesale comparison chart & table + historical price disclaimer | `GET /suppliers/compare` |

> **Protected Routes:** All 7 dashboard routes (`/`, `/assistant`, `/bills`, `/stock`, `/reorder`, `/sales`, `/suppliers`) are wrapped in `AuthGuard` (`src/components/auth/AuthGuard.tsx`) and redirect unauthenticated visitors to `/login`. Client-side route protection is paired with server-side Supabase JWT validation and PostgreSQL RLS once the backend is connected.

---

## Demo Limitations (Important)

While `BACKEND_INTEGRATION_ENABLED` is `false` in `src/lib/api/apiClient.ts`:
- **Persistent Demo Notice:** Every dashboard route displays the non-dismissible `"Demo Preview Data — Backend Not Connected"` banner (`src/components/shared/DemoBanner.tsx`).
- **Synthetic Data Only:** All metrics, stock items, sales rows, bill draft items, reorder items, and supplier rates come from `src/lib/demo/previewData.ts` via `src/lib/adapters/previewAdapters.ts`.
- **No Fake Mutations:**
  - Sending a text or voice command in `/assistant` displays a `"Not Recorded"` / `"Awaiting backend integration"` notice—no sale or stock update is claimed.
  - Uploading a bill or editing draft quantities in `/bills` does not call Gemini AI or update inventory; the `"Confirm Delivery & Update Stock (Awaiting Backend)"` button remains disabled.
  - Missing Supabase environment variables block live sign-in/sign-up instead of simulating an authenticated session.

---

## Screen Previews

All 9 routes support desktop (`1280×800` sidebar layout), mobile (`390×844` bottom navigation bar with `More` sheet), and full Urdu RTL (`dir="rtl"`):

- **Home (`/`):** Emerald-tinted welcome card, Today's Sales / Total Stock / Low-Stock KPI cards, 3 quick-action cards, Recent Business Activities, and Alerts & Reorder Reminders.
- **Assistant (`/assistant`):** Large circular microphone recorder (`MediaRecorder`, live timer, stop/cancel, `<audio>` playback), 4 clickable Urdu/Roman Urdu command chips, and conversation feed.
- **Bills (`/bills`):** Image upload & preview (`JPG`/`PNG`/`WebP` ≤ 10 MB, mobile rear camera capture), editable synthetic draft fields, live deterministic warning panel (price increase, short delivery, total mismatch, uncertain item), `-`/`+` received-quantity verification, and disabled confirmation section.
- **Stock (`/stock`) & Reorder (`/reorder`):** Searchable/filterable inventory table & mobile cards, plus dedicated urgency-filtered reorder advice cards.
- **Sales (`/sales`) & Suppliers (`/suppliers`):** Responsive Recharts PKR bar charts, `Asia/Karachi` date filtering, and monthly supplier comparison with the historical-price disclaimer.

To capture fresh local screenshots, start the dev server (`npm.cmd run dev`) and inspect `http://localhost:3000` in browser DevTools across desktop (`1280×800`) and mobile (`390×844`).

---

## Backend Integration Checklist (For Backend Teammate)

Follow `backend/API_CONTRACT.md` and keep paths exact (no extra API prefix):

1. **Publish `backend/API_CONTRACT.md`**
   - Document request/response JSON schemas, multipart field names for `POST /voice` and `POST /bill`, and the supporting bill-confirmation endpoint.
2. **Replace Placeholder Types in `src/types/api.ts`**
   - Replace `unknown` placeholders for `VoiceResponsePayload`, `ChatRequestPayload`, `ChatResponsePayload`, `BillDraftResponsePayload`, `StockResponsePayload`, `SalesResponsePayload`, `SupplierCompareResponsePayload`, and `ReorderResponsePayload`.
3. **Update Endpoint Services in `src/lib/api/`**
   - `src/lib/api/voice.ts`: Confirm exact multipart field name for `POST /voice` (currently `formData.append("audio", ...)` in `src/components/assistant/VoiceRecorderCard.tsx`).
   - `src/lib/api/chat.ts`: Confirm request body shape for `POST /chat` (currently `{ message: trimmed }` placeholder in `src/components/assistant/AssistantWorkspace.tsx`).
   - `src/lib/api/bill.ts`: Confirm exact multipart field name for `POST /bill` (currently `formData.append("file", ...)` in `src/components/bills/BillUploadCard.tsx`) and wire `confirmReviewedBillPlaceholder()` to the canonical bill-confirmation endpoint.
   - `src/lib/api/stock.ts` (`GET /stock`), `sales.ts` (`GET /sales`), `suppliers.ts` (`GET /suppliers/compare`), `reorder.ts` (`GET /reorder`): Confirm query parameters and response types.
4. **Verify Auth Header & CORS**
   - `src/lib/api/apiClient.ts` automatically attaches `Authorization: Bearer <supabase_access_token>` via `getSupabaseAccessToken()`.
   - Configure FastAPI CORS to allow the Next.js origin (`http://localhost:3000` locally and the Vercel domain in production) and `Authorization` header.
5. **Map Responses in `src/lib/adapters/previewAdapters.ts`**
   - Add live response-to-UI mappers (keeping `src/types/ui.ts` view models intact so UI components require minimal changes).
   - Remove or gate `DemoBanner` / `[Demo]` labels once live authenticated data is active, and enable the bill confirmation button in `src/components/bills/BillReviewWorkspace.tsx`.
6. **Enable Live API Calls**
   - Set `BACKEND_INTEGRATION_ENABLED = true` in `src/lib/api/apiClient.ts` and configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `NEXT_PUBLIC_API_BASE_URL` in `frontend/.env.local`.
