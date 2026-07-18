# Aviritech Sales Tracker

React + Vite front end backed by Supabase. Built for Aviritech sales officers and branch supervisors to log field visits, cold calls, and pipeline progress.

## Stack
- React (Vite)
- Supabase (`@supabase/supabase-js`)
- Deployed on Vercel

## Environment variables
Set these in Vercel's project settings (Settings → Environment Variables) — never commit real values to the repo:

| Name | Value |
|---|---|
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase anon/public key |

For local development, copy `.env.example` to `.env` and fill in the same values.

## Local development (optional)
```bash
npm install
npm run dev
```

## Deployment
This repo is set up to deploy on Vercel with zero build configuration — Vercel auto-detects Vite. Push to `main` and Vercel redeploys automatically once the project is connected.
