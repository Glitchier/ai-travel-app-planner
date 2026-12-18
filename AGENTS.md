# Travelingo: agent guide

Monorepo with two apps. Setup and env vars: [README.md](README.md). API reference: `/docs` on the running backend.

- `frontend/`: Next.js 16 App Router. **pnpm only** (never npm/yarn). Read [frontend/AGENTS.md](frontend/AGENTS.md) before editing: this Next.js version has breaking changes (`proxy.ts` replaces middleware, `params`/`searchParams` are Promises).
- `backend/`: FastAPI. **uv only** (`uv add`, `uv run`).

## Rules
- All app data goes through the FastAPI API; the browser uses Supabase only for auth. App tables have RLS with no policies on purpose.
- AI goes through the `AIProvider` protocol in `backend/app/integrations/ai/`. `AI_PROVIDER=gemini` (default, free tier) or `claude`. Never fake AI responses; missing keys return `503 ai_not_configured`.
- Never hardcode or log secrets. Only `NEXT_PUBLIC_*` vars reach the browser. Don't keep auth tokens in localStorage.
- Frontend: Server Components by default; TanStack Query for server state; shadcn/ui components (never native date/time pickers). Colours only through the shadcn theme tokens in `frontend/app/globals.css`; no custom colour classes. Fonts: Figtree (body), Lobster (`font-display`, accents and logo only).
- Don't invent stats, ratings or reviews in the UI.
- SEO: site name and URL live in `frontend/lib/site.ts` (`NEXT_PUBLIC_SITE_URL`). Public pages set `title`, `description` and `alternates.canonical`; a page that sets `openGraph` must spread `OG_BASE`, because it replaces the parent's. New signed-in routes go under `(dashboard)` (inherits `noindex`) and into `PROTECTED` in `frontend/proxy.ts` (also feeds `robots.txt`).
- The demo login (`DEMO_EMAIL`) must stay undeletable: check `Settings.is_demo()` on the backend, `profile.is_demo` in the UI.
- Deploying: [DEPLOY.md](DEPLOY.md). Keep it in step when you add env vars, migrations or hosts.

## Checks (run before saying something works)
```bash
cd frontend && pnpm typecheck && pnpm lint && pnpm test && pnpm build
cd backend && uv run ruff check . && uv run pytest -q
```
Backend tests ignore `backend/.env`, so they never touch real Supabase or AI.
