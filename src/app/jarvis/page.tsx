'use client'

import { useCallback, useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { MainLayout } from '@/components/layout/MainLayout'
import { Loader2 } from 'lucide-react'

type Tab = 'today' | 'calendar' | 'tasks' | 'diary' | 'focus'
type CalStatus = {
  configured: boolean
  school: { connected: boolean; email: string | null }
  personal: { connected: boolean; email: string | null }
  events?: Array<{ id: string; title: string; start: string; end?: string }>
}

export default function JarvisPage() {
  const { status } = useSession()
  const router = useRouter()
  const [tab, setTab] = useState<Tab>('today')
  const [cal, setCal] = useState<CalStatus | null>(null)
  const [plan, setPlan] = useState<Record<string, unknown> | null>(null)
  const [focus, setFocus] = useState<Record<string, unknown> | null>(null)
  const [text, setText] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/auth/login')
  }, [status, router])

  const load = useCallback(async () => {
    try {
      const [c, p, f] = await Promise.all([
        fetch('/api/jarvis/calendar?events=1').then((r) => r.json()),
        fetch('/api/jarvis/plan').then((r) => r.json()),
        fetch('/api/jarvis/focus').then((r) => r.json()).catch(() => ({})),
      ])
      setCal(c); setPlan(p); setFocus(f)
    } catch { /* keep previous state */ }
  }, [])

  useEffect(() => { if (status === 'authenticated') void load() }, [status, load])

  async function submitPlan() {
    if (!text.trim()) return
    setBusy(true); setMsg('')
    try {
      const r = await fetch('/api/jarvis/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, use_llm: true }),
      })
      const d = await r.json()
      setMsg(r.ok ? `Planned ${(d.tasks || []).length} task(s).` : (d.error || 'Failed'))
      if (r.ok) { setText(''); await load() }
    } finally { setBusy(false) }
  }

  async function endOfDay() {
    setBusy(true)
    try {
      const r = await fetch('/api/jarvis/diary')
      setMsg(r.ok ? 'Diary review sent to the board.' : 'Board unreachable')
    } finally { setBusy(false) }
  }

  async function writeEvent() {
    if (!text.trim()) return
    setBusy(true)
    try {
      const r = await fetch('/api/jarvis/calendar', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: text, start: new Date(Date.now() + 86400000).toISOString() }),
      })
      const d = await r.json()
      setMsg(d.ok ? 'Written to your personal calendar.' : (d.error || 'Failed'))
      if (d.ok) { setText(''); await load() }
    } finally { setBusy(false) }
  }

  if (status === 'loading') return <div className="flex h-screen items-center justify-center"><Loader2 className="h-10 w-10 animate-spin" /></div>
  if (status === 'unauthenticated') return null

  const tabs: Array<[Tab, string]> = [
    ['today', 'Today'], ['calendar', 'Calendar'], ['tasks', 'Plan'],
    ['diary', 'Diary'], ['focus', 'Focus'],
  ]

  return (
    <MainLayout>
      <div className="mx-auto max-w-5xl space-y-6 p-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">JARVIS — academic mentor</h1>
            <p className="text-sm text-muted-foreground">Local-first. Your personal data never leaves the board.</p>
          </div>
          <div className="flex gap-2">
            {tabs.map(([key, label]) => (
              <button key={key} onClick={() => setTab(key)}
                className={`rounded px-3 py-2 text-sm ${tab === key ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {msg && <p className="rounded bg-muted p-3 text-sm">{msg}</p>}

        {tab === 'today' && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Today&apos;s brief</h2>
            <pre className="whitespace-pre-wrap rounded bg-muted p-4 text-sm">
              {String(plan?.text || 'Board unreachable')}
            </pre>
            <p className="text-xs text-muted-foreground">
              Tasks: {String((plan as { tasks?: unknown[] })?.tasks?.length ?? 0)} ·
              Focus: {String((focus as { focus_pct?: number })?.focus_pct ?? '—')}%
            </p>
          </section>
        )}

        {tab === 'calendar' && (
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">Two Google accounts</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded border p-4">
                <h3 className="font-medium">School calendar (read-only)</h3>
                <p className="text-sm text-muted-foreground">
                  {cal?.school?.connected ? `Connected: ${cal.school.email}` : 'Not connected'}
                </p>
                <a className="mt-2 inline-block rounded bg-primary px-3 py-2 text-sm text-primary-foreground"
                  href="/api/jarvis/calendar/connect?purpose=school">Connect school</a>
              </div>
              <div className="rounded border p-4">
                <h3 className="font-medium">Personal calendar (write)</h3>
                <p className="text-sm text-muted-foreground">
                  {cal?.personal?.connected ? `Connected: ${cal.personal.email}` : 'Not connected'}
                </p>
                <a className="mt-2 inline-block rounded bg-primary px-3 py-2 text-sm text-primary-foreground"
                  href="/api/jarvis/calendar/connect?purpose=personal">Connect personal</a>
              </div>
            </div>
            <h3 className="font-medium">Upcoming school deadlines</h3>
            <ul className="space-y-1 text-sm">
              {(cal?.events || []).map((e) => (
                <li key={e.id} className="rounded bg-muted p-2">
                  {e.title} <span className="text-muted-foreground">{e.start}</span>
                </li>
              ))}
              {!cal?.events?.length && <li className="text-muted-foreground">No events yet.</li>}
            </ul>
            <div className="space-y-2">
              <input className="w-full rounded border bg-background p-2" value={text}
                onChange={(e) => setText(e.target.value)} placeholder="Event title for personal calendar" />
              <button disabled={busy} onClick={writeEvent}
                className="rounded bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50">
                Write to personal calendar
              </button>
            </div>
          </section>
        )}

        {tab === 'tasks' && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Tell JARVIS what you have to do</h2>
            <textarea className="h-28 w-full rounded border bg-background p-3" value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="I have to revise Networks chapter 4 and finish the DCDV assignment by Dec 20" />
            <button disabled={busy} onClick={submitPlan}
              className="rounded bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50">
              Auto-sort into a timetable
            </button>
            <ul className="space-y-2">
              {((plan as { tasks?: Array<{ id: string; title: string; scheduled_start?: string }> })?.tasks || []).map((t) => (
                <li key={t.id} className="rounded bg-muted p-3 text-sm">
                  <span className="font-medium">{t.title}</span>
                  <span className="ml-2 text-muted-foreground">{t.scheduled_start}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {tab === 'diary' && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">End-of-day review</h2>
            <p className="text-sm text-muted-foreground">Marks missed tasks, reschedules them and writes the diary locally on the board.</p>
            <button disabled={busy} onClick={endOfDay}
              className="rounded bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50">
              Run end-of-day review
            </button>
          </section>
        )}

        {tab === 'focus' && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Focus telemetry</h2>
            <pre className="whitespace-pre-wrap rounded bg-muted p-4 text-sm">
              {JSON.stringify(focus, null, 2)}
            </pre>
          </section>
        )}

        <p className="text-xs text-muted-foreground">
          Local-only controls (board sync, voice notes) live at <code>/jarvis/local</code> and are
          unreachable from the public web.
        </p>
      </div>
    </MainLayout>
  )
}
