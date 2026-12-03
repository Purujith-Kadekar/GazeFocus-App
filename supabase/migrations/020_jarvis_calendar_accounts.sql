-- Ventuno JARVIS: two Google Calendar accounts per user.
--   school   = READ-ONLY view of deadlines, quizzes, assignments
--   personal = WRITE account where the mentor creates/updates events
--
-- This is a NEW table. The existing CalendarAccount (single write account used
-- by GazeFocus's agent scheduling) is deliberately untouched.
CREATE TABLE IF NOT EXISTS "JarvisCalendarAccount" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "purpose" TEXT NOT NULL CHECK ("purpose" IN ('school', 'personal')),
  "provider" TEXT NOT NULL DEFAULT 'google',
  "email" TEXT,
  "accessToken" TEXT,
  "refreshToken" TEXT,
  "tokenExpiresAt" TIMESTAMPTZ,
  "scope" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE ("userId", "purpose")
);

ALTER TABLE "JarvisCalendarAccount" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "JarvisCalendarAccount" FROM anon, authenticated;

-- Server-side API routes use the service-role key and bypass RLS, exactly
-- like CalendarAccount in migration 016. No client grants are given.
