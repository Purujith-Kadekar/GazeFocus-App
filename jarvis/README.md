# GazeFocus ↔ Ventuno JARVIS integration

Local-only academic automation. The Chrome extension reports what you are
actually doing to the board; the board's mentor compares it with your plan and
warns you through the desk companion when you drift.

## Webapp: JARVIS academic tracker (sub-route of GazeFocus)

No second app. Navigate to **`/jarvis`** after signing in with the existing
Firebase/NextAuth login. Tabs: Today, Calendar, Tasks, Diary, Focus.

### Two Google accounts
Apply `supabase/migrations/020_jarvis_calendar_accounts.sql` (new table
`JarvisCalendarAccount`, one row per `(user, purpose)`; the existing
GazeFocus `CalendarAccount` is untouched).

- **school** — OAuth scope `calendar.readonly`. Only READ. Deadlines, quizzes
  and assignments flow into the mentor. Connect at
  `/api/jarvis/calendar/connect?purpose=school`.
- **personal** — OAuth scope `calendar.events`. Only WRITE. The mentor creates
  and updates events here. Connect at
  `/api/jarvis/calendar/connect?purpose=personal`.

Callback: `/api/jarvis/calendar/callback`. It reuses the **same** OAuth client
as GazeFocus (`GOOGLE_CALENDAR_CLIENT_ID/SECRET`, falling back to
`GOOGLE_CLIENT_ID` / `AUTH_GOOGLE_ID`). Add both redirect URIs in Google Cloud:

```
https://<your-domain>/api/jarvis/calendar/callback
http://localhost:3000/api/jarvis/calendar/callback
```

OAuth state is a 10-minute JWT bound to the user **and** the purpose, so a
callback cannot be replayed for the other account.

### Local-only route (invisible on the web)
`/jarvis/local` and `/api/jarvis/local/*` return **404** for every request
unless all of these hold:

1. `JARVIS_LOCAL_TOKEN` is set (fail-closed: unset ⇒ nothing is local, so a
   Vercel deploy cannot expose it),
2. header `x-jarvis-token` equals it,
3. the source IP is loopback or a LAN subnet,
4. the request has a signed-in GazeFocus user.

Env for a local/dev deploy:

```
JARVIS_LOCAL_TOKEN=<long random string>
JARVIS_BOARD_URL=http://192.168.29.204:8091
JARVIS_APP_URL=http://192.168.29.204:8090
```

### Privacy
The webapp is a thin proxy. Personal profile, diary, focus telemetry and voice
transcripts are stored only on the board. The only Google traffic is the
school read and personal write — no personal memory is ever sent to search or
calendar APIs.

## Ready-to-load extension (no patching needed)
- `gazefocus-jarvis-extension/` — complete unpacked extension folder based on the
  `with-Insta` variant. In Chrome: `chrome://extensions` → Developer mode →
  **Load unpacked** → select this folder.
- `gazefocus-jarvis-extension.zip` — same folder zipped (9 MB) for copying to the
  Windows machine; extract it first, then load the extracted folder.

The manifest is named **GazeFocus — Ventuno JARVIS v1.3.6** and already carries
the `tabs` permission plus both board host permissions. The bridge defaults to
`http://ventunoq.local:8091` and falls back automatically to
`http://192.168.29.204:8091`. All manifest-referenced files were verified present.

## Committable files in this folder
- `apply-extension-patch.py` — idempotent patcher for both tracked extension variants.
- `jarvis-bridge.js` — source of the telemetry bridge that gets installed into
  `extension/<variant>/shared/` (note: `/extension/` is gitignored in this repo).
- `ventuno-jarvis-api.service` — copy to the board at
  `/etc/systemd/system/ventuno-jarvis-api.service`.

## Webapp endpoints (tracked, commit-ready)
- `GET  /api/jarvis/plan`   — today's plan from the board.
- `POST /api/jarvis/plan`   — `{text, use_llm?}` → board auto-sorts into timed tasks.
- `POST /api/jarvis/checkin`— `{id, done}` → board marks the task and enforces/reschedules.
- `POST /api/jarvis/focus`  — fallback telemetry forwarder `{kind:'tabs'|'youtube'|'shorts', ...}`.

Env: `JARVIS_BOARD_URL` (default `http://192.168.29.204:8091`), optionally
`JARVIS_SYNC_TOKEN`. No personal data is stored by the webapp; it is a pure
local proxy. A cloud deploy cannot reach the board and will return 503.

## Apply the extension patch
```bash
cd GazeFocus-App
python3 jarvis/apply-extension-patch.py
```
Then load the unpacked `extension/with-Insta` (or `pure-YouTube`) folder in
`chrome://extensions`. In the extension options, set the board URL
`jarvis_board_url` in `chrome.storage.local` to `http://ventunoq.local:8091`
(the default). Chrome MV3 requires `http://ventunoq.local:8091/*` in
`host_permissions` — the patch adds it.

## What the extension sends
1. **All tabs + active tab** on tab change, every minute, and on alarm —
   `POST /api/focus/tabs` with `{device, active:{url,title}, tabs:[...], ts}`.
   Query strings and fragments are stripped before leaving the browser.
2. **YouTube progress** — reuses the existing `VIDEO_PROGRESS` message and
   forwards `{youtubeId, currentTime, duration, completed}` to
   `/api/focus/youtube`. The board checks it against the planned playlist.
3. **Shorts guard** — reuses `SHOW_TOAST` and forwards the doomscroll event to
   `/api/focus/shorts`, which triggers a STRICT companion warning.

The board API never forwards this data to the web. Only scrubbed academic
search queries ever leave the machine.
