# 👁 GazeFocus

> A YouTube learning platform that pauses your video when you stop looking at it.

No extensions. No installs. Just open it, paste a YouTube link, and let it watch you back.

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![CI](https://github.com/Purujith-Kadekar/GazeFocus-App/actions/workflows/ci.yml/badge.svg)](https://github.com/Purujith-Kadekar/GazeFocus-App/actions/workflows/ci.yml)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

**[Live App](https://gaze-focus.vercel.app)** · Built with Next.js, MediaPipe, PostgreSQL

---

## The idea

I kept catching myself watching lectures while actually staring at my phone. The video would be 10 minutes ahead of where my brain was. GazeFocus fixes that one specific problem — it uses your webcam to track where you're looking, and pauses the video the moment you drift. No nudges, no timers, no gamification. Just a hard stop.

---

## What it does

### Eye tracking

The core feature. Your webcam runs [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) locally in the browser — head pose and iris position are analysed every frame. When you look away for longer than your chosen threshold, the video pauses. When you look back, it resumes.

Everything runs in WebAssembly. No video frames, no gaze coordinates, nothing leaves your browser tab.

**Three focus modes** to match how your session is going:
- `Light` — generous grace period, good for casual watching or note-taking
- `Moderate` — balanced, works well for most study sessions
- `Strict` — pauses fast, for when you genuinely need to be locked in

**Distraction counter** tracks how many times you looked away per session.

### Video player

Wraps the YouTube IFrame API in a distraction-free shell — no recommendations sidebar, no comments, no autoplay queue. Controls for playback speed and progress tracking. Videos are marked complete when you finish them.

### Timestamped notes

Take notes while a video is playing. Each note is attached to the exact timestamp. Click any note later and the video jumps straight to that moment. Works well for reviewing long lectures.

### Folders & playlists

Organise your learning into folders. Import entire YouTube playlists by pasting a URL — the app pulls all videos via the YouTube Data API and keeps them in sync.

**Auto-sync**: a scheduled GitHub Actions job (daily) triggers a sync of your channels and playlists. Manual sync is available via the Refresh button on any playlist page.

Drag-and-drop reordering for folders and videos (powered by dnd-kit).

### Todo list

A per-session task list attached to your learning. Tick off concepts as you cover them.

### Progress tracking

Watch time, session streaks, completion status per video. Nothing fancy — just the numbers that matter.

---

## Auth

Google OAuth and email/password via NextAuth.js. Protected admin portal at `/admin/login` for content management.

Credentials signup now uses email OTP verification:
- Email/password users must verify ownership using a time-limited code sent by email.
- Welcome email is sent after OTP verification succeeds.
- Google OAuth users are treated as verified and receive their welcome email on first successful Google signup.

---

## Running it

**Prerequisites:** Node.js 20+, a free [Supabase](https://supabase.com) project, and a webcam (desktop Chrome/Edge recommended).

```bash
# clone and install
git clone https://github.com/Purujith-Kadekar/GazeFocus-App
cd GazeFocus-App
npm install

# set up environment: copy the template and fill in the REQUIRED values
cp .env.example .env.local

# apply the database schema (Supabase migrations), in numeric order:
# paste supabase/migrations/*.sql into the Supabase Dashboard SQL Editor,
# or use the Supabase CLI:
# supabase link --project-ref <your-ref> && supabase db push

npm run dev
```

Open `http://localhost:3000`.

Before opening a PR run `npm run lint`, `npm run typecheck` and `npm run build`.
See [CONTRIBUTING.md](CONTRIBUTING.md) for the full workflow.

### Environment variables

The full list with comments is in [`.env.example`](.env.example).

| Variable | Required | What it's for |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | Supabase service-role key (used server-side by the API routes) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ | Supabase anon (public) key |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `..._AUTH_DOMAIN`, `..._PROJECT_ID`, `..._STORAGE_BUCKET`, `..._MESSAGING_SENDER_ID`, `..._APP_ID`, `..._MEASUREMENT_ID` | optional | Firebase web config (browser-extension login bridge) |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | optional | Firebase Admin service-account JSON (server-side) |
| `DB_TIMEOUT_MS` | optional | Database request timeout |
| `AUTH_SESSION_MAX_AGE_SECONDS` / `AUTH_SESSION_UPDATE_AGE_SECONDS` | optional | Session lifetime / refresh interval |
| `USER_BLOCK_CACHE_TTL_MS` | optional | Cache TTL for blocked-user checks |
| `JARVIS_BOARD_URL`, `JARVIS_APP_URL`, `JARVIS_SYNC_TOKEN`, `JARVIS_LOCAL_TOKEN` | optional | Local "Jarvis" hardware companion; leave empty if you don't run one |
| `NEXTAUTH_SECRET` | ✅ | Session signing key — `openssl rand -base64 32` |
| `NEXTAUTH_URL` | ✅ | Public base URL of the deployment (OAuth callbacks) |
| `ADMIN_USERNAME` | ✅ | Admin portal username |
| `ADMIN_PASSWORD` | ✅ | Admin portal password |
| `ADMIN_SECRET` | ✅ | Admin JWT signing key — falls back to `NEXTAUTH_SECRET` |
| `AUTH_GOOGLE_ID` | optional | Google OAuth client ID |
| `AUTH_GOOGLE_SECRET` | optional | Google OAuth client secret |
| `SMTP_USER` | optional | SMTP login email/user (for signup welcome mails) |
| `SMTP_PASS` | optional | SMTP app password/secret |
| `SMTP_FROM` | optional | From address shown to users (defaults to `SMTP_USER`) |
| `SMTP_HOST` | optional | SMTP host (default: `smtp.gmail.com`) |
| `SMTP_PORT` | optional | SMTP port (default: `465`) |
| `SMTP_SECURE` | optional | `true` for SSL (`465`), `false` for STARTTLS ports |
| `EMAIL_VERIFICATION_SECRET` | optional | Secret used to hash email OTP values (falls back to `NEXTAUTH_SECRET`) |
| `EMAIL_OTP_LENGTH` | optional | OTP length (default: `6`) |
| `EMAIL_OTP_EXPIRY_MINUTES` | optional | OTP validity in minutes (default: `10`) |
| `EMAIL_OTP_RESEND_COOLDOWN_SECONDS` | optional | Minimum seconds before resend (default: `60`) |
| `EMAIL_OTP_MAX_ATTEMPTS` | optional | Max invalid OTP tries before requiring resend (default: `5`) |
| `YOUTUBE_API_KEY` | optional | Required for playlist import and auto-sync |
| `NEXT_PUBLIC_URL` | optional | Public base URL (default: `http://localhost:3000`) |
| `CRON_SECRET` | optional | Authenticates internal cron endpoints |
| `GOOGLE_CALENDAR_CLIENT_ID` | optional | Google OAuth client ID for Calendar event sync — falls back to `GOOGLE_CLIENT_ID`, then to `AUTH_GOOGLE_ID` |
| `GOOGLE_CALENDAR_CLIENT_SECRET` | optional | Google OAuth client secret for Calendar event sync — same fallback chain as above |
| `GOOGLE_CALENDAR_REDIRECT_URI` | optional | Override for the OAuth redirect URI (default: `<NEXTAUTH_URL>/api/calendar/google/callback`) |

> **Google Calendar sync setup (least-effort path):** reuse the same Google
> Cloud OAuth client you already use for login (`AUTH_GOOGLE_ID`/`AUTH_GOOGLE_SECRET`)
> — in the Google Cloud Console add the `calendar.events` + `userinfo.email`
> scopes and the authorized redirect URI
> `https://<your-domain>/api/calendar/google/callback` (locally:
> `http://localhost:3000/api/calendar/google/callback`), and enable the Google
> Calendar API for the project. No new env vars needed. Prefer a separate
> client instead? Set `GOOGLE_CALENDAR_CLIENT_ID` / `GOOGLE_CALENDAR_CLIENT_SECRET`.
> One-way task → event sync: tasks with a due date/time are created, updated,
> and removed in the connected user's primary calendar. See `AGENT_SETUP.md`.

---

## Stack

| | |
|---|---|
| Framework | Next.js 16 (App Router) + TypeScript |
| Styling | Tailwind CSS + shadcn/ui |
| Eye tracking | MediaPipe Tasks Vision (Face Landmarker) via WebAssembly |
| Database | Supabase Postgres |
| Auth | NextAuth.js (Google OAuth + credentials); optional Firebase bridge for an external browser extension (not in this repo) |
| State | Zustand |
| Data fetching | TanStack Query |
| Drag and drop | dnd-kit |
| Video | YouTube IFrame API |
| Background jobs | GitHub Actions schedule (daily channel sync) |

---

## Project structure

```
src/
├── app/                  Next.js App Router — pages and API routes
│   └── api/
│       ├── auth/         NextAuth endpoints
│       ├── cron/         Background sync scheduler
│       └── youtube/      Playlist import and sync
├── components/
│   ├── player/           Video player, eye tracker, notes panel
│   ├── layout/           Sidebar, header, nav
│   └── ui/               shadcn/ui base components
├── hooks/
│   └── useFocusEngine    Core gaze detection and pause logic
├── lib/
│   └── eye-tracking/     GazeEngine — MediaPipe integration
└── store/                Zustand stores
```

---

## How the eye tracking actually works

1. Camera access is requested when you open a video
2. MediaPipe processes each frame locally — head yaw, pitch, and iris position
3. The focus engine compares gaze direction against your chosen mode's threshold
4. Below threshold for longer than the grace period → video pauses
5. Gaze returns to screen → video resumes immediately

The engine exposes a live focus state (`focused` / `distracted`) and a running distraction count for the current session.

---

## Caveats

- YouTube API key is optional but without it, playlist import won't work — you'd need to add videos individually
- Eye tracking accuracy varies with lighting. A well-lit face pointing at the screen works best
- Mobile browsers don't support the MediaPipe WebAssembly build reliably — this is a desktop-first app
- Auto-sync is triggered by a GitHub Actions schedule that calls `/api/cron/sync-channels` using `CRON_SECRET` and `VERCEL_APP_URL` repository secrets

---

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) and our
[Code of Conduct](CODE_OF_CONDUCT.md). Look for issues labelled
[`good first issue`](https://github.com/Purujith-Kadekar/GazeFocus-App/labels/good%20first%20issue).

---

## License

MIT, see [LICENSE](LICENSE).

---

Built by [Purujith Kadekar](https://github.com/Purujith-Kadekar)
