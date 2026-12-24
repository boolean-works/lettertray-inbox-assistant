"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Alert from "react-bootstrap/Alert"
import Button from "react-bootstrap/Button"
import ListGroup from "react-bootstrap/ListGroup"
import Spinner from "react-bootstrap/Spinner"
import { STAFF } from "@/content/agency"
import { clock, day, when } from "@/engine/time"
import type { Triage } from "@/engine/types"
import { demoNow, resetDemo, skipTo, updateItem, useDemo, useTick, type ItemState } from "@/lib/demo"
import { useInbox, useStatus, type Entry } from "@/lib/inbox"
import { slaView } from "@/lib/sla"
import { CategoryChip, SlaChip } from "./chips"
import { TriageView } from "./triage-view"

type Queue = "open" | "emergency" | "urgent" | "routine" | "rent" | "lease" | "complaint" | "other" | "spam" | "done"

const QUEUES: { id: Queue; label: string; test: (t: Triage) => boolean }[] = [
  { id: "open", label: "Open", test: () => true },
  { id: "emergency", label: "Emergencies", test: (t) => t.emergency.escalate },
  { id: "urgent", label: "Urgent repairs", test: (t) => t.category === "maintenance_urgent" && !t.emergency.escalate },
  { id: "routine", label: "Routine repairs", test: (t) => t.category === "maintenance_routine" },
  { id: "rent", label: "Rent", test: (t) => t.category === "rent" },
  { id: "lease", label: "Lease", test: (t) => t.category === "lease" },
  { id: "complaint", label: "Complaints", test: (t) => t.category === "complaint" },
  { id: "other", label: "Other", test: (t) => t.category === "general" },
  { id: "spam", label: "Spam", test: (t) => t.category === "spam" },
]

interface Row {
  entry: Entry
  triage: Triage
  item: ItemState
  done: boolean
}

export function InboxApp() {
  const { entries, error } = useInbox()
  const demo = useDemo()
  const status = useStatus()
  const real = useTick()
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const selected = params.get("m")
  const [queue, setQueue] = useState<Queue>("open")
  const [busy, setBusy] = useState<string | null>(null)
  const [arrivals, setArrivals] = useState<Entry[]>([])
  const seen = useRef<Set<string> | null>(null)

  const now = demo && real ? demoNow(demo, real) : null

  const rows: Row[] = useMemo(() => {
    if (!entries || !demo || now === null) return []
    return entries
      .filter((e) => e.arrives <= now)
      .map((entry) => {
        const item = demo.items[entry.email.id] ?? {}
        const triage = item.ai ?? entry.triage
        const done = Boolean(entry.handled) || item.status === "replied" || item.status === "done" || item.status === "spam"
        return { entry, triage, item, done }
      })
  }, [entries, demo, now])

  // Notice new arrivals (not the ones already there when the page opened).
  useEffect(() => {
    if (!entries || now === null) return
    const arrived = entries.filter((e) => e.arrives <= now)
    if (seen.current === null) {
      seen.current = new Set(arrived.map((e) => e.email.id))
      return
    }
    const fresh = arrived.filter((e) => !seen.current!.has(e.email.id))
    if (fresh.length) {
      for (const e of fresh) seen.current.add(e.email.id)
      setArrivals((a) => [...fresh, ...a].slice(0, 3))
    }
  }, [entries, now])

  const select = useCallback(
    (id: string | null) => {
      const q = new URLSearchParams(params.toString())
      if (id) q.set("m", id)
      else q.delete("m")
      router.replace(`${pathname}${q.size ? `?${q}` : ""}`, { scroll: false })
    },
    [params, pathname, router],
  )

  const askClaude = useCallback(async (row: Row) => {
    setBusy(row.entry.email.id)
    try {
      const res = await fetch("/api/triage", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ raw: row.entry.raw, ai: true }) })
      const data = await res.json()
      if (data.ai === "ok") updateItem(row.entry.email.id, { ai: { ...data.triage, emailId: row.entry.email.id }, draft: undefined, aiNote: undefined })
      else
        updateItem(row.entry.email.id, {
          aiNote: data.ai === "limit" ? "You've reached today's limit of Claude requests on this demo." : (data.aiError ?? "Claude isn't available, so the rules result stays."),
        })
    } catch {
      updateItem(row.entry.email.id, { aiNote: "Couldn't reach the server. The rules result stays." })
    } finally {
      setBusy(null)
    }
  }, [])

  if (error) return <Alert variant="danger">{error}</Alert>
  if (!entries || !demo || now === null)
    return (
      <div className="flex items-center gap-2 py-10" role="status">
        <Spinner size="sm" aria-hidden="true" /> Reading the sample inbox…
      </div>
    )

  const next = entries.filter((e) => e.arrives > now).sort((a, b) => a.arrives - b.arrives)[0]
  const open = rows.filter((r) => !r.done)
  const doneRows = rows.filter((r) => r.done)
  const counts = Object.fromEntries(QUEUES.map((q) => [q.id, open.filter((r) => q.test(r.triage)).length])) as Record<Queue, number>
  const list = (queue === "done" ? doneRows : open.filter((r) => QUEUES.find((q) => q.id === queue)!.test(r.triage))).sort(order(now))
  const current = rows.find((r) => r.entry.email.id === selected) ?? null
  const overdue = open.filter((r) => slaView(r.triage.sla, now).kind === "overdue").length

  return (
    <div className="grid gap-3">
      <section aria-label="Demo controls" className="demo-bar flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-3 py-2">
        <p className="m-0 text-sm">
          <span className="mono">Demo time</span>{" "}
          <strong>
            {day(now)}, {clock(now)}
          </strong>{" "}
          <span className="opacity-75">Brisbane</span>
        </p>
        <p className="m-0 text-sm">
          {open.length} open · {counts.emergency} emergency · {overdue} overdue
        </p>
        <p className="m-0 text-sm opacity-90">{status === null ? "Checking the AI…" : status.claude ? `Claude is on (${status.model})` : "AI off: rules and templates"}</p>
        <div className="ms-auto flex flex-wrap gap-2">
          {next && (
            <Button variant="light" onClick={() => skipTo(next.arrives + 500)}>
              Deliver the next email ({clock(next.arrives)})
            </Button>
          )}
          <Button
            variant="outline-light"
            onClick={() => {
              if (window.confirm("Start the demo again? Your replies and edits will be cleared.")) {
                resetDemo()
                seen.current = null
                setArrivals([])
                select(null)
              }
            }}
          >
            Reset
          </Button>
        </div>
      </section>

      <div className="inbox-grid" data-open={current ? "true" : "false"}>
        <section className="inbox-list" aria-label="Inbox">
          <div className="grid gap-2">
            <div className="queue-strip" role="group" aria-label="Show">
              {[...QUEUES, { id: "done" as Queue, label: "Done", test: () => true }].map((q) => (
                <Button key={q.id} size="sm" variant={queue === q.id ? "primary" : "outline-secondary"} aria-pressed={queue === q.id} onClick={() => setQueue(q.id)}>
                  {q.label} <span className="opacity-75">{q.id === "done" ? doneRows.length : counts[q.id]}</span>
                </Button>
              ))}
            </div>
            {list.length === 0 ? (
              <p className="muted py-6 text-center">{queue === "done" ? "Nothing done yet." : "Nothing here. Nice."}</p>
            ) : (
              <ListGroup as="ul" className="shadow-sm">
                {list.map((r) => (
                  <ListGroup.Item as="li" key={r.entry.email.id} className="p-0" active={r.entry.email.id === selected} data-danger={r.triage.emergency.escalate && !r.done}>
                    <button
                      type="button"
                      className="grid w-full gap-1 border-0 bg-transparent p-3 text-start"
                      style={{ color: "inherit" }}
                      aria-current={r.entry.email.id === selected ? "true" : undefined}
                      onClick={() => select(r.entry.email.id)}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold">{r.entry.email.from.name || r.entry.email.from.address}</span>
                        <span className="shrink-0 text-sm muted">{when(r.entry.arrives, now)}</span>
                      </span>
                      <span className="truncate">{r.entry.email.subject}</span>
                      <span className="flex flex-wrap items-center gap-2">
                        <CategoryChip triage={r.triage} />
                        <SlaChip view={slaView(r.triage.sla, now, r.item.sentAt ?? r.entry.handled?.at)} />
                        <span className="text-sm muted">{STAFF[r.triage.route.assignee].name.split(" ")[0]}</span>
                      </span>
                    </button>
                  </ListGroup.Item>
                ))}
              </ListGroup>
            )}
          </div>
        </section>

        <section className="inbox-detail min-w-0" aria-label="Selected email">
          {current ? (
            <TriageView
              key={current.entry.email.id + (current.item.ai ? "-ai" : "")}
              email={current.entry.email}
              triage={current.triage}
              now={now}
              item={current.item}
              status={status}
              mode="inbox"
              file={current.entry.file}
              handled={current.entry.handled}
              aiBusy={busy === current.entry.email.id}
              onBack={() => select(null)}
              onAskClaude={() => askClaude(current)}
              onDraft={(text) => updateItem(current.entry.email.id, { draft: text })}
              onSend={(text) => updateItem(current.entry.email.id, { status: "replied", sentBody: text, sentAt: now, edited: text !== current.triage.draft?.body })}
              onMark={(s) => updateItem(current.entry.email.id, { status: s })}
              onCheck={(checks) => updateItem(current.entry.email.id, { checks })}
            />
          ) : (
            <div className="hidden rounded-lg border bg-white p-4 lg:block">
              <h2 className="h5">Pick an email</h2>
              <p className="muted mb-0">
                Emergencies sit at the top, then whatever is due soonest. Open one to see why it was filed there, who has it, the reply timer and the draft.
              </p>
            </div>
          )}
        </section>
      </div>

      <div className="toast-stack" aria-live="polite">
        {arrivals.map((e) => {
          const danger = e.triage.emergency.escalate
          return (
            <div key={e.email.id} role={danger ? "alert" : "status"} className={`rounded-lg border p-3 shadow ${danger ? "border-poinciana bg-white" : "bg-white"}`}>
              <p className="m-0 font-semibold">{danger ? "Emergency email just arrived" : "New email"}</p>
              <p className="m-0 text-sm">
                {e.email.from.name}: {e.email.subject}
              </p>
              <div className="mt-2 flex gap-2">
                <Button
                  size="sm"
                  variant={danger ? "danger" : "primary"}
                  onClick={() => {
                    select(e.email.id)
                    setArrivals((a) => a.filter((x) => x !== e))
                  }}
                >
                  Open it
                </Button>
                <Button size="sm" variant="outline-secondary" onClick={() => setArrivals((a) => a.filter((x) => x !== e))}>
                  Dismiss
                </Button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Emergencies first, then urgent, then whatever is due soonest; no-SLA mail last. */
function order(now: number) {
  return (a: Row, b: Row) => {
    const rank = (r: Row) => (r.triage.emergency.escalate ? 0 : r.triage.category === "maintenance_urgent" ? 1 : r.triage.sla.dueAt ? 2 : 3)
    if (rank(a) !== rank(b)) return rank(a) - rank(b)
    const due = (r: Row) => (r.triage.sla.dueAt ? Date.parse(r.triage.sla.dueAt) : Number.MAX_SAFE_INTEGER)
    if (due(a) !== due(b)) return due(a) - due(b)
    return b.entry.arrives - a.entry.arrives || (now ? 0 : 0)
  }
}
