# AIBox — AI Job Agent

An AI career agent: upload a resume, get real job matches with AI-scored fit, chat with an AI career coach, and track applications.

## Stack
- Frontend: Vite + React + TypeScript, Supabase JS client for auth/DB
- Backend: Vercel Serverless Functions (`/api/agent/*`)
- AI: Gemini 2.5 Flash (structured JSON output for scoring/parsing)
- Job data: Greenhouse, Lever, Ashby (company job boards) + RemoteOK — no scraping of LinkedIn/Indeed/Naukri (blocked by their ToS)

## Setup

### 1. Install
```
npm install
```

### 2. Environment variables
Copy `.env.example` → `.env.local` and fill in real values (rotate any previously-used keys — see git history / prior chats for context on why).

### 3. Supabase
Run `supabase_migration_chat_messages.sql` in the Supabase SQL editor. You'll also need `profiles` and `user_jobs` tables — see `src/components/AIJobAgent.tsx` for the expected shape (Profile and JobRow types) if these don't exist yet.

### 4. Run locally
```
vercel dev
```
(Using `vercel dev` instead of plain `vite dev` so the `/api/agent/*` serverless functions run alongside the frontend.)

### 5. Deploy
Push to GitHub — Vercel will auto-deploy if the repo is connected to a Vercel project. Set the same env vars in Vercel Project Settings → Environment Variables.

## Status
- ✅ Auth (Supabase)
- ✅ Profile management
- ✅ Real resume parsing (PDF text extraction + Gemini structured extraction)
- ✅ Real job matching (Greenhouse/Lever/Ashby/RemoteOK + Gemini structured scoring)
- ✅ AI chat with persistent memory + profile context
- ⬜ Cover letter generator
- ⬜ ATS resume checker
- ⬜ Mock interview prep
- ⬜ Daily scheduled scans (Vercel Cron)
- ⬜ Auto-fill application drafts (not autonomous auto-submit — most ATSs' ToS don't allow that)

## Known gap
`src/components/styles.css` is currently a placeholder covering all class names used in the UI — the original design CSS wasn't available when this was scaffolded. Swap in the real stylesheet whenever you have it.
