# Contributing to GazeFocus

Thanks for helping out! GazeFocus is a Next.js web app that pauses YouTube
videos when you look away (MediaPipe runs in the browser). Please read our
[Code of Conduct](CODE_OF_CONDUCT.md) first.

## 1. Pick an issue
- Browse issues labelled `good first issue` (`level-1`), `level-2` or `level-3`.
- **Comment to get assigned before you start.** One contributor per issue; if
  there is no activity for 5 days, it may be reassigned.
- Want to add something new? Open an issue first and wait for a maintainer's OK.

## 2. Set up locally
```bash
git clone https://github.com/<your-username>/GazeFocus-App
cd GazeFocus-App
git remote add upstream https://github.com/Purujith-Kadekar/GazeFocus-App
npm install
cp .env.example .env.local     # fill in the REQUIRED values
```
1. Create a free Supabase project and run `supabase/migrations/*.sql` in order
   (SQL editor, or `supabase link` + `supabase db push`).
2. `npm run dev` then open http://localhost:3000
3. Optional services (Google login, Firebase, SMTP, YouTube API, Calendar) can be
   left blank; the related features just stay disabled.

Requires Node.js 20+ and a webcam to try eye tracking (desktop Chrome/Edge works best).

## 3. Branch naming
Branch from an up-to-date `main`:

| Type | Pattern | Example |
|---|---|---|
| Feature | `feat/<short-name>` | `feat/notes-markdown-export` |
| Bug fix | `fix/<short-name>` | `fix/playlist-sync-timeout` |
| Docs | `docs/<short-name>` | `docs/env-table` |
| Chore/refactor | `chore/<short-name>` | `chore/add-ci` |

## 4. Before you open a PR
```bash
npm run lint
npx tsc --noEmit
npm run build
```
Also test your change manually in the browser. For eye-tracking changes, try
Light, Moderate and Strict modes and attach a short screen recording or GIF.

## 5. Pull request rules
- Link the issue: `Closes #123`. One issue per PR, keep PRs small.
- Use the PR template; add screenshots for any UI change (desktop + mobile width).
- Never commit secrets, `.env*` files or personal data.
- Use [Conventional Commit](https://www.conventionalcommits.org/) style messages: `fix: stop timer when tab hidden`.
- Be responsive to review comments. Stale PRs (7+ days with no reply) may be closed.
- Do not open spam or duplicate PRs; they may be marked invalid.

## 6. Code style
- TypeScript, functional React components, Tailwind + shadcn/ui components in `src/components/ui`.
- Prefer small, typed functions; avoid `any`.
- API routes live in `src/app/api/**`; always check the session and return proper status codes.

## 7. Where to ask for help
Open a GitHub Discussion/issue, or ask in the project's channel for the program
(add your Discord/WhatsApp invite link here).
