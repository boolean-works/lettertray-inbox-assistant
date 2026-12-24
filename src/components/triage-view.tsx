"use client"

import Link from "next/link"
import { useId, useMemo, useState } from "react"
import Alert from "react-bootstrap/Alert"
import Button from "react-bootstrap/Button"
import Card from "react-bootstrap/Card"
import Form from "react-bootstrap/Form"
import Modal from "react-bootstrap/Modal"
import Spinner from "react-bootstrap/Spinner"
import { STAFF, findTenantByEmail, propertyById } from "@/content/agency"
import { sectionById } from "@/content/policy"
import { checkDraft } from "@/engine/draft-check"
import { detect } from "@/engine/emergency"
import { clock, when } from "@/engine/time"
import type { Email, Triage } from "@/engine/types"
import type { ItemState } from "@/lib/demo"
import type { Status } from "@/lib/inbox"
import { slaView } from "@/lib/sla"
import { CategoryChip, SlaChip } from "./chips"
import { Highlight } from "./highlight"

export interface TriageViewProps {
  email: Email
  triage: Triage
  now: number
  item?: ItemState
  status: Status | null
  mode: "inbox" | "try"
  file?: string
  handled?: { by: string; at: number; note: string }
  aiBusy?: boolean
  onAskClaude?: () => void
  onDraft?: (text: string) => void
  onSend?: (text: string) => void
  onMark?: (status: "done" | "spam") => void
  onCheck?: (checks: string[]) => void
  onBack?: () => void
}

const CHECKS = ["Called the tenant", "Called the nominated repairer", "Sent a written reply"]

export function TriageView(p: TriageViewProps) {
  const { email, triage, now, item } = p
  const sentAt = item?.sentAt ?? (p.handled ? p.handled.at : undefined)
  const view = slaView(triage.sla, now, sentAt)
  const headingId = useId()
  return (
    <article aria-labelledby={headingId} className="grid gap-3">
      {p.onBack && (
        <div className="lg:hidden">
          <Button variant="outline-secondary" onClick={p.onBack}>
            ← Back to the inbox
          </Button>
        </div>
      )}
      <Banner {...p} />
      <header className="grid gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <CategoryChip triage={triage} />
          <SlaChip view={view} />
          <span className="text-sm muted">
            {triage.categorySource === "claude" ? `Filed by Claude (${triage.draft?.model ?? "model"}), checked by the rules` : "Filed by the rules"}
          </span>
        </div>
        <h2 id={headingId} className="m-0 text-xl">
          {email.subject ? <Highlight text={email.subject} hits={triage.emergency.hits} annotate={false} /> : "(no subject)"}
        </h2>
        <p className="m-0 text-sm muted">
          From <strong style={{ color: "#1c1a29" }}>{email.from.name || email.from.address}</strong> &lt;{email.from.address}&gt; · received{" "}
          {when(Date.parse(email.date), now)}
          {p.mode === "inbox" && p.file && (
            <>
              {" "}
              · <a href={p.file}>original .eml</a>
            </>
          )}
        </p>
      </header>
      <Facts {...p} viewText={view.text} used={view.used} sentAt={sentAt} />
      <Card>
        <Card.Body>
          <h3 className="h6 mb-2">The email</h3>
          <Body email={email} triage={triage} />
          {email.attachments.length > 0 && (
            <p className="mb-0 mt-3 text-sm muted">
              Attached: {email.attachments.map((a) => `${a.filename} (${a.mimeType}, ${Math.ceil(a.size / 1024)} KB)`).join(", ")}
            </p>
          )}
        </Card.Body>
      </Card>
      <Reply {...p} />
    </article>
  )
}

function Banner({ triage, now, item, handled, onCheck, mode }: TriageViewProps) {
  const e = triage.emergency
  const live = e.hits.filter((h) => !h.suppressed)
  if (e.escalate) {
    const who = STAFF[triage.route.assignee]
    const at = Date.parse(triage.sla.startedAt)
    const checks = item?.checks ?? []
    return (
      <Alert variant="danger" className="mb-0" role="alert">
        <Alert.Heading as="h2" className="h5">
          Emergency: escalated at {clock(at)}
        </Alert.Heading>
        <p className="mb-2">
          {e.aiFlag ? (
            <>Claude flagged a possible emergency the rules didn&apos;t: {e.aiFlag}</>
          ) : (
            <>
              The emergency rules matched {live.filter((h) => h.tier === "danger").map((h) => `${h.label.toLowerCase()} (“${h.match}”)`).join(", ")} before any AI
              ran.
            </>
          )}{" "}
          Routed to <strong>{who.name}</strong>
          {triage.route.cc.length ? `, copied to ${triage.route.cc.map((c) => STAFF[c].name).join(", ")}` : ""}.
        </p>
        <p className="mb-2 text-sm">
          {mode === "inbox" ? "Sandbox: no alert was sent. With the alert webhook set, on-call gets a message the moment this arrives." : "On a real mailbox, on-call gets an alert the moment this arrives."}
        </p>
        {handled ? (
          <p className="mb-0 text-sm">
            <strong>Handled before the demo started (sample history):</strong> {handled.note}
          </p>
        ) : (
          onCheck && (
            <fieldset className="mt-1">
              <legend className="mb-0 text-sm font-semibold">Before you close it</legend>
              <div className="flex flex-wrap gap-x-5">
                {CHECKS.map((c) => (
                  <Form.Check
                    key={c}
                    id={`chk-${triage.emailId}-${c}`}
                    label={c}
                    checked={checks.includes(c)}
                    onChange={(ev) => onCheck(ev.target.checked ? [...checks, c] : checks.filter((x) => x !== c))}
                  />
                ))}
              </div>
            </fieldset>
          )
        )}
        <span className="visually-hidden">Now {clock(now)}</span>
      </Alert>
    )
  }
  if (e.emergencyRepair) {
    return (
      <Alert variant="warning" className="mb-0">
        <strong>Emergency repair</strong> under s 214 of the Queensland tenancy Act: {live.map((h) => `${h.label.toLowerCase()} (“${h.match}”)`).join(", ")}. It goes to the
        urgent queue; nobody is paged because nobody is in danger right now.
      </Alert>
    )
  }
  return null
}

function Facts({ triage, email, viewText, used, sentAt }: TriageViewProps & { viewText: string; used: number; sentAt?: number }) {
  const x = triage.extracted
  const tenant = findTenantByEmail(email.from.address)
  const property = propertyById(x.property?.id)
  const due = triage.sla.dueAt ? Date.parse(triage.sla.dueAt) : null
  return (
    <Card>
      <Card.Body className="grid gap-4 sm:grid-cols-2 grid-min">
        <dl className="m-0 grid gap-2">
          <div>
            <dt className="text-sm muted">Who</dt>
            <dd className="m-0">
              {x.tenant ? (
                <>
                  {x.tenant.name}, tenant{tenant ? ` · ${tenant.tenant.mobile}` : ""}
                </>
              ) : x.owner ? (
                <>{x.owner}, owner</>
              ) : (
                <>Not on file{x.matchedBy === "text" ? " (property found from the text)" : ""}</>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-sm muted">Property</dt>
            <dd className="m-0">{property ? `${property.label} · ${property.kind} · ${property.id}` : "Not found: confirm with the sender"}</dd>
          </div>
          <div>
            <dt className="text-sm muted">Issue</dt>
            <dd className="m-0">{x.issue}</dd>
          </div>
        </dl>
        <dl className="m-0 grid gap-2">
          <div>
            <dt className="text-sm muted">Routed to</dt>
            <dd className="m-0">
              <strong>{STAFF[triage.route.assignee].name}</strong> ({STAFF[triage.route.assignee].role})
              {triage.route.cc.length > 0 && <>, copied to {triage.route.cc.map((c) => STAFF[c].name).join(", ")}</>}
              <div className="text-sm muted">{triage.route.reason}</div>
            </dd>
          </div>
          <div>
            <dt className="text-sm muted">Reply timer</dt>
            <dd className="m-0">
              {triage.sla.label}
              {due && (
                <div className="text-sm muted">
                  Due {when(due, sentAt ?? Date.parse(email.date))} · {viewText}
                </div>
              )}
              {due && sentAt === undefined && (
                <Meter used={used} />
              )}
            </dd>
          </div>
        </dl>
        <details className="sm:col-span-2">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Why it was filed this way</summary>
          <ul className="mb-0 mt-1 text-sm">
            {triage.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
            <li>Triage took {triage.ms} ms{triage.categorySource === "claude" ? " (including the Claude call)" : " in your browser"}.</li>
          </ul>
        </details>
      </Card.Body>
    </Card>
  )
}

/** The email text with rule matches marked. The pipeline records one match per rule (often from the subject), so the body is scanned again for display. */
function Body({ email, triage }: { email: Email; triage: Triage }) {
  const hits = useMemo(() => [...triage.emergency.hits, ...detect("", email.text).hits], [email.text, triage.emergency.hits])
  return (
    <div className="mail-body">
      <Highlight text={email.text} hits={hits} />
    </div>
  )
}

function Reply(p: TriageViewProps) {
  const { triage, email, item, status } = p
  const [confirm, setConfirm] = useState(false)
  const original = triage.draft?.body ?? ""
  const text = item?.draft ?? original
  const tenant = findTenantByEmail(email.from.address)
  const flags = useMemo(() => checkDraft(text, { email: email.from.address, mobile: tenant?.tenant.mobile, names: tenant?.property.tenants.map((t) => t.name) }), [text, email.from.address, tenant])
  const sent = item?.status === "replied"
  const fieldId = useId()

  if (p.handled) return null
  if (triage.category === "spam") {
    return (
      <Card>
        <Card.Body className="grid gap-2">
          <h3 className="h6 m-0">No reply</h3>
          <p className="m-0">This looks like spam or phishing, so nothing is drafted. Don&apos;t click its links.</p>
          {p.onMark && item?.status !== "spam" && (
            <div>
              <Button variant="outline-secondary" onClick={() => p.onMark?.("spam")}>
                Confirm spam and delete
              </Button>
            </div>
          )}
          {item?.status === "spam" && <p className="m-0 text-sm muted">Deleted as spam (sandbox).</p>}
        </Card.Body>
      </Card>
    )
  }
  const d = triage.draft
  return (
    <Card>
      <Card.Body className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="h6 m-0">{sent ? "Reply sent" : "Draft reply"}</h3>
          <span className="text-sm muted">
            {d?.source === "claude" ? `Written by Claude (${d.model}); a person checks and sends it` : "From a template (the AI is off for this draft); a person checks and sends it"}
          </span>
        </div>
        {sent ? (
          <>
            <Alert variant="success" className="mb-0">
              Sent by you at {clock(item!.sentAt!)}
              {item?.edited ? ", after your edits" : ""}. Sandbox: nothing left this page.
            </Alert>
            <div className="mail-body rounded border bg-white p-3">{item?.sentBody}</div>
          </>
        ) : (
          <Form.Group controlId={fieldId}>
            <Form.Label className="visually-hidden">Reply to {email.from.name || email.from.address}</Form.Label>
            <Form.Control as="textarea" rows={11} value={text} onChange={(e) => p.onDraft?.(e.target.value)} style={{ fontSize: ".95rem" }} />
          </Form.Group>
        )}
        {d && d.citations.length > 0 && (
          <div>
            <h4 className="h6 mb-1 text-sm">Policy it cites</h4>
            <ul className="mb-0 grid gap-1 ps-3 text-sm">
              {d.citations.map((c, i) => (
                <li key={`${c.section}-${i}`}>
                  {c.verified ? <span className="text-forest font-semibold">Checked</span> : <span className="text-poinciana font-semibold">Not found in the policy</span>}{" "}
                  <Link href={`/policy#s-${c.section.replace(".", "-")}`}>
                    {c.section} {sectionById(c.section)?.title ?? ""}
                  </Link>
                  : “{c.quote.length > 160 ? `${c.quote.slice(0, 159)}…` : c.quote}”
                </li>
              ))}
            </ul>
          </div>
        )}
        {d?.note && (
          <p className="m-0 text-sm">
            <strong>Note for you from Claude:</strong> {d.note}
          </p>
        )}
        {!sent && flags.length > 0 && (
          <Alert variant="warning" className="mb-0 text-sm" aria-live="polite">
            <strong>Check before sending:</strong>
            <ul className="mb-0 ps-3">
              {flags.map((f) => (
                <li key={f.text}>{f.text}</li>
              ))}
            </ul>
          </Alert>
        )}
        {!sent && (
          <div className="flex flex-wrap gap-2">
            {p.onSend && (
              <Button variant="primary" onClick={() => setConfirm(true)} disabled={!text.trim()}>
                Send reply…
              </Button>
            )}
            {p.onAskClaude && status?.claude && (
              <Button variant="outline-primary" onClick={p.onAskClaude} disabled={p.aiBusy}>
                {p.aiBusy ? (
                  <>
                    <Spinner size="sm" aria-hidden="true" /> Asking Claude…
                  </>
                ) : d?.source === "claude" ? (
                  "Ask Claude again"
                ) : (
                  "Ask Claude for a draft"
                )}
              </Button>
            )}
            {item?.draft !== undefined && item.draft !== original && (
              <Button variant="outline-secondary" onClick={() => p.onDraft?.(original)}>
                Undo my edits
              </Button>
            )}
            {p.onMark && (
              <Button variant="outline-secondary" onClick={() => p.onMark?.("done")}>
                Close without replying
              </Button>
            )}
          </div>
        )}
        {!sent && status && !status.claude && <p className="m-0 text-sm muted">The Claude path is off on this demo (no API key), so drafts come from the agency&apos;s templates.</p>}
        {item?.aiNote && <p className="m-0 text-sm text-poinciana">{item.aiNote}</p>}
      </Card.Body>
      <Modal show={confirm} onHide={() => setConfirm(false)} centered aria-labelledby={`${fieldId}-confirm`}>
        <Modal.Header closeButton>
          <Modal.Title id={`${fieldId}-confirm`} as="h2" className="h5">
            Send this reply?
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="grid gap-2">
          <p className="m-0 text-sm">
            <strong>To:</strong> {email.from.address}
            <br />
            <strong>Subject:</strong> {email.subject.startsWith("Re:") ? email.subject : `Re: ${email.subject}`}
          </p>
          <div className="mail-body max-h-64 overflow-auto rounded border bg-white p-2 text-sm" tabIndex={0} role="region" aria-label="The reply">
            {text}
          </div>
          <Alert variant="info" className="mb-0 text-sm">
            Sandbox: nothing is sent from this demo. On a real mailbox, Lettertray saves the approved reply as a draft in Gmail or Outlook and you send it from there.
          </Alert>
          {flags.length > 0 && <p className="m-0 text-sm text-poinciana">{flags.length === 1 ? "1 check" : `${flags.length} checks`} still flagged above.</p>}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={() => setConfirm(false)}>
            Keep editing
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setConfirm(false)
              p.onSend?.(text)
            }}
          >
            Mark as sent (sandbox)
          </Button>
        </Modal.Footer>
      </Modal>
    </Card>
  )
}

function Meter({ used }: { used: number }) {
  const pct = Math.round(used * 100)
  return (
    <div className="progress mt-1" role="progressbar" aria-label="Share of the reply time used" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} style={{ height: ".5rem" }}>
      <div className={`progress-bar ${used >= 1 ? "bg-danger" : used > 0.75 ? "bg-warning" : "bg-success"}`} style={{ width: `${pct}%` }} />
    </div>
  )
}
