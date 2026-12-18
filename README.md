# WEB TRACK

Church Members and Activity Tracking System (React + Vite, Tailwind CSS, Supabase).

## Tech Stack
- Frontend: React + Vite (JavaScript), Tailwind CSS, React Router, Lucide React
- Backend & Security: Supabase (PostgreSQL, Auth, Row Level Security)
- Version Control & Hosting: Git/GitHub, Vercel

## Local Setup
1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env.local` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (never commit `.env.local` or expose service-role keys).
3. Start dev server: `npm run dev`

## Initial Structure
- `public/` — Static assets
- `src/` — Application source (`assets/`, `index.css`, `main.jsx`, `App.jsx`)
- `.env.example` — Environment variable template
- `package.json` — Scripts and dependencies
- `vite.config.js` — Vite and Tailwind CSS plugin configuration
