# JARVIS webapp update — apply steps

Unzip this archive **at the root of the GazeFocus-App repo** (the folder that
contains `package.json`). Paths are already relative to that root.

## 1. Supabase migration
Run `supabase/migrations/020_jarvis_calendar_accounts.sql` in the Supabase SQL
Editor (or `supabase db push`). It only creates the new `JarvisCalendarAccount`
table — the existing GazeFocus `CalendarAccount` table is untouched.

## 2. Google Cloud OAuth
Add both redirect URIs to the same OAuth client used by GazeFocus:

```
https://<your-domain>/api/jarvis/calendar/callback
http://localhost:3000/api/jarvis/calendar/callback
```

Scopes are requested automatically: `calendar.readonly` for the school account
and `calendar.events` for the personal account.

## 3. Environment
Required for the two-account calendar:
```
GOOGLE_CALENDAR_CLIENT_ID=...        # or existing GOOGLE_CLIENT_ID / AUTH_GOOGLE_ID
GOOGLE_CALENDAR_CLIENT_SECRET=...    # or existing equivalents
NEXTAUTH_SECRET=...                  # already required by GazeFocus
```

For the local-only console (`/jarvis/local`) and board proxy:
```
JARVIS_LOCAL_TOKEN=<long random string>   # leave UNSET in production to keep it hidden
JARVIS_BOARD_URL=http://192.168.29.204:8091
JARVIS_APP_URL=http://192.168.29.204:8090
```

## 4. Use it
- Sign in with the normal GazeFocus login, open `/jarvis` (sidebar link).
- In Calendar, connect **school** (read-only) and **personal** (write).
- Tasks tab: type a commitment → auto-sorted into a timed plan on the board.
- Diary tab: end-of-day review → reschedules missed work.
- `/jarvis/local` is 404 from the public web; on the LAN it needs the token.

## 5. Verify + commit
```
node node_modules/typescript/bin/tsc --noEmit     # only pre-existing .next errors expected
git status
git add supabase/migrations/020_jarvis_calendar_accounts.sql \
        src/lib/calendar/jarvis-google.ts src/lib/jarvis-local.ts \
        src/app/api/jarvis src/app/jarvis \
        src/components/layout/Sidebar.tsx src/components/layout/MainLayout.tsx \
        src/types/supabase.ts jarvis/README.md \
        jarvis/apply-extension-patch.py jarvis/jarvis-bridge.js
git commit -m "Add JARVIS academic mentor webapp route and two-account calendar"
```

The unpacked Chrome extension is packaged separately as
`gazefocus-jarvis-extension.zip` (already on the NAS). It is **not** required for
the webapp; `/extension/` is gitignored in this repo.
