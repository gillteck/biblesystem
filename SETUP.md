# Sanctuary Broadcast — setup

## Run
Use Node.js 22.12 or newer and npm.

```sh
npm install
npm run dev
```

Run tests with `npm test` and a TypeScript check with `npm run typecheck`.

## Environment (.env, managed by Lovable Cloud — example only)
```
VITE_SUPABASE_URL=https://your-project.example
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
SUPABASE_URL=...            # server only
SUPABASE_PUBLISHABLE_KEY=... # server only
LOVABLE_API_KEY=...          # server only, AI topic finder
```
No service-role key is used anywhere in the app.

## Database
Schema, RLS policies, seed templates, the `main` session and a short public-domain KJV sample are in `drizzle/migrations/0000_broadcast_schema.sql`.

## Roles
The first account to sign up becomes admin. Later accounts are view-only until an admin ticks "Operator" on the Admin page.

## OBS / vMix
Browser source at 1920×1080: `/output/<session>` (all), `?mode=full`, `?mode=lower`. URLs are listed on the OBS / vMix page.

## Keyboard
Enter/Space = send preview to live · H = hide/show · C = clear (confirm) · B = blackout (confirm).
