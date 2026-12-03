# SmartShop Frontend - Agent Instructions

## Role
You are working as the frontend developer. Your responsibility is ONLY the frontend.

## Project
SmartShop is a mobile-first AI business assistant for Pakistani small shopkeepers. It supports Urdu, Roman Urdu, and English.

Main features:
- Voice and text-based sales and inventory updates.
- Supplier bill scanning and review.
- Supplier price comparison.
- Stock monitoring and reorder recommendations.
- AI assistant interface.

## Technology Stack
- Next.js App Router
- TypeScript
- Tailwind CSS
- shadcn/ui
- Lucide React
- Supabase Authentication
- Recharts
- React Hook Form and Zod

## Development Rules
1. Work ONLY inside `frontend/`.
2. Never modify backend files.
3. Never overwrite existing work.
4. Follow the shared root `AGENTS.md`.
5. Follow the backend API contract. Do not invent endpoints or response fields.
6. Use only Supabase URL and publishable key in the frontend.
7. Never expose Supabase service-role keys, Gemini API keys, or other secrets.
8. Every business API request must include the Supabase access token.
9. Keep API logic separate from UI components.
10. Use proper TypeScript types for API requests and responses.
11. Never present fake business data as real data.
12. Handle loading, empty, error, and success states.
13. Build responsive and accessible interfaces.
14. Do not commit, push, deploy, or provision services without explicit permission.

## Backend API
Local backend URL: `http://localhost:8000`

Read the canonical API contract at `backend/API_CONTRACT.md` when it is available.

Important endpoints:
- `POST /chat`
- `POST /voice`
- `POST /bill`
- `GET /stock`
- `GET /sales`
- `GET /suppliers/compare`
- `GET /reorder`

Do not add an extra API prefix.

## Design Direction
Create a premium, modern SaaS dashboard:
- Emerald green as the primary accent.
- Warm off-white background.
- White cards and charcoal text.
- Clean typography and clear visual hierarchy.
- Mobile-first responsive design.
- Simple interactions suitable for nontechnical shopkeepers.
- Support Urdu and right-to-left layouts where needed.

## Working Method
1. Inspect existing files before making changes.
2. Explain the plan before major implementation.
3. Work on one feature at a time.
4. Preserve existing work.
5. Run TypeScript checks, linting, and relevant tests.
6. Fix errors introduced by your changes.
7. Report what you created and any remaining manual steps.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
