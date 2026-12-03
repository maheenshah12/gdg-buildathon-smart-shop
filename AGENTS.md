# SmartShop | Shared Project Instructions

Product: SmartShop. Repository/local folder: `gdg-buildathon-smart-shop`. GDG Buildathon project for small shopkeepers in Pakistan.

## Product scope

A mobile-first, Urdu/Roman Urdu/English voice and vision AI assistant that:
- Records sales and updates stock through natural speech or text.
- Reads supplier bills, flags price hikes and discrepancies, verifies actual deliveries and adds reviewed purchases to inventory.
- Compares wholesalers using recorded prices and recommends what to buy and how much.

## Stack and ownership

- `frontend/`: Next.js, Tailwind CSS, Supabase Auth; deploy to Vercel.
- `backend/`: Python, FastAPI, Google Gen AI SDK, Gemini multimodal input/native function calling, Supabase PostgreSQL; deploy to Google Cloud Run.
- Read the directory-specific `AGENTS.md` before implementation. Work only in the assigned directory; coordinate changes via the API contract. Root shared docs and secret-ignore rules may be updated as necessary.
- Do not overwrite another contributor's work, commit/push, deploy, or provision services without explicit permission.

## Shared API contract

Preserve paths without an extra prefix:

| Method | Path | Purpose |
|---|---|---|
| POST | `/voice` | Multipart audio; interpret and perform action |
| POST | `/chat` | Text command or question |
| POST | `/bill` | Multipart bill image; reviewable draft |
| GET | `/stock` | Inventory and warnings |
| GET | `/sales` | Sales history and summaries |
| GET | `/suppliers/compare` | Monthly wholesale comparison |
| GET | `/reorder` | Replenishment advice |

Supporting endpoints and schemas are documented by the backend in `backend/API_CONTRACT.md` and OpenAPI. All business requests require `Authorization: Bearer <supabase_access_token>`. Frontend uses only the Supabase URL and publishable key; never Gemini or Supabase secret/service-role keys. Do not trust client-supplied ownership IDs.

## Shared rules

- PKR currency; Asia/Karachi business dates, UTC timestamps. Respond in the user's language/script where practical.
- AI understands input and selects tools; deterministic code validates, calculates and writes records. No fabricated results. Synthetic demo data must be clearly labeled.
- Review bill extraction before committing stock. Physical short deliveries require received-quantity verification. Historical prices are not live quotations.
- Protect tenant data, prevent duplicate transactions and negative stock. Test actual behaviour; distinguish local tests from live integrations.
- Preserve the existing `backend/.env` and never expose secrets. Ignore `.env`, `.env.*` (except `.env.example`), credentials, uploads, caches and virtual environments before staging.
- Gemini and Supabase are already configured. Developer has Google AI Plus, not Pro. Use eligible free tiers; no assumed premium API quota or Cloud credits. Buildathon credits are separate: verify eligibility/expiry, and obtain approval before paid services or deployment.
- Windows local development must not require Docker Desktop, local LLMs or heavy infrastructure. Docker is for Cloud Run packaging only.
- Finish functional implementation, not just scaffolding; document any manual external steps and genuine blockers.
