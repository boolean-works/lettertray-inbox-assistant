"use client"

import { useState } from "react"
import Alert from "react-bootstrap/Alert"
import Button from "react-bootstrap/Button"
import Card from "react-bootstrap/Card"
import Form from "react-bootstrap/Form"
import ButtonGroup from "react-bootstrap/ButtonGroup"
import Spinner from "react-bootstrap/Spinner"
import type { Email, Triage } from "@/engine/types"
import { useTick, type ItemState } from "@/lib/demo"
import { useStatus } from "@/lib/inbox"
import { TriageView } from "./triage-view"

/** Examples are short and fictional. Tenants' addresses come from the sample register so the property is found. */
const EXAMPLES = [
  { label: "Hot water's gone", from: "ella.marsh@example.com", name: "Ella Marsh", subject: "No hot water", body: "Hi, the hot water system stopped working last night and there's no hot water at all this morning. We have a baby so it's a bit urgent. Can someone come out?\n\nThanks, Ella" },
  { label: "Smell of gas", from: "ben.ashworth@example.com", name: "Ben Ashworth", subject: "strong gas smell", body: "There's a really strong smell of gas near the meter by the side gate and it's getting into the kitchen. What should we do?" },
  { label: "Not an emergency", from: "ella.marsh@example.com", name: "Ella Marsh", subject: "Inspection next week", body: "Hi, just confirming the routine inspection next Thursday. No smell of gas or anything like that since the plumber came, all good now. Is 10 am still the time?" },
  { label: "Rent trouble", from: "ben.ashworth@example.com", name: "Ben Ashworth", subject: "Rent this fortnight", body: "Hi, I've had my hours cut and I'll be short on rent this fortnight. Can we set up a payment plan? I can pay half on Friday and the rest next week." },
  { label: "Phishing", from: "billing@rent-portal-verify.example.net", name: "Tenancy Portal", subject: "Action required: verify your bank details", body: "Your rental account has been suspended. Click here to verify your bank details within 24 hours or your bond will be forfeited." },
]

export function TryForm() {
  const status = useStatus()
  const real = useTick()
  const [mode, setMode] = useState<"fields" | "raw">("fields")
  const [fields, setFields] = useState({ from: "", name: "", subject: "", body: "" })
  const [raw, setRaw] = useState("")
  const [ai, setAi] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ email: Email; triage: Triage; ai: string; aiError?: string } | null>(null)
  const [item, setItem] = useState<ItemState>({})

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await fetch("/api/triage", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(mode === "raw" ? { raw, ai } : { ...fields, ai }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? "Something went wrong.")
        return
      }
      setResult(data)
      setItem({})
      requestAnimationFrame(() => document.getElementById("result")?.focus())
    } catch {
      setError("Couldn't reach the server. Try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start grid-min">
      <Card>
        <Card.Body>
          <Form onSubmit={submit} className="grid gap-3">
            <div>
              <p className="mb-1 text-sm font-semibold">Start from an example</p>
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.map((x) => (
                  <Button
                    key={x.label}
                    size="sm"
                    variant="outline-secondary"
                    onClick={() => {
                      setMode("fields")
                      setFields({ from: x.from, name: x.name, subject: x.subject, body: x.body })
                    }}
                  >
                    {x.label}
                  </Button>
                ))}
              </div>
            </div>
            <ButtonGroup aria-label="How to enter the email">
              <Button variant={mode === "fields" ? "primary" : "outline-primary"} aria-pressed={mode === "fields"} onClick={() => setMode("fields")}>
                Write it
              </Button>
              <Button variant={mode === "raw" ? "primary" : "outline-primary"} aria-pressed={mode === "raw"} onClick={() => setMode("raw")}>
                Paste the raw source
              </Button>
            </ButtonGroup>
            {mode === "fields" ? (
              <div className="grid gap-3">
                <Form.Group controlId="t-from">
                  <Form.Label>From (email address)</Form.Label>
                  <Form.Control type="email" value={fields.from} onChange={(e) => setFields({ ...fields, from: e.target.value })} placeholder="someone@example.com" autoComplete="off" />
                  <Form.Text>A tenant on the sample register (try an example) is matched to their property.</Form.Text>
                </Form.Group>
                <Form.Group controlId="t-name">
                  <Form.Label>Name</Form.Label>
                  <Form.Control value={fields.name} onChange={(e) => setFields({ ...fields, name: e.target.value })} autoComplete="off" />
                </Form.Group>
                <Form.Group controlId="t-subject">
                  <Form.Label>Subject</Form.Label>
                  <Form.Control value={fields.subject} onChange={(e) => setFields({ ...fields, subject: e.target.value })} autoComplete="off" />
                </Form.Group>
                <Form.Group controlId="t-body">
                  <Form.Label>Email</Form.Label>
                  <Form.Control as="textarea" rows={8} value={fields.body} onChange={(e) => setFields({ ...fields, body: e.target.value })} required />
                </Form.Group>
              </div>
            ) : (
              <Form.Group controlId="t-raw">
                <Form.Label>Raw email (.eml source, headers and body)</Form.Label>
                <Form.Control as="textarea" rows={14} value={raw} onChange={(e) => setRaw(e.target.value)} className="mono" style={{ fontSize: ".8rem" }} required />
                <Form.Text>In Gmail: ⋮ → Show original. In Outlook: View → View message source. Up to 200 KB.</Form.Text>
              </Form.Group>
            )}
            {status?.claude ? (
              <Form.Check id="t-ai" label={`Also ask Claude (${status.model}); a person still checks the result`} checked={ai} onChange={(e) => setAi(e.target.checked)} />
            ) : (
              <p className="m-0 text-sm muted">{status ? "The Claude path is off on this demo (no API key), so this uses the rules and the agency's templates." : "Checking whether the AI is on…"}</p>
            )}
            <div>
              <Button type="submit" disabled={busy}>
                {busy ? (
                  <>
                    <Spinner size="sm" aria-hidden="true" /> Triaging…
                  </>
                ) : (
                  "Triage this email"
                )}
              </Button>
            </div>
            {error && (
              <Alert variant="danger" className="mb-0">
                {error}
              </Alert>
            )}
          </Form>
        </Card.Body>
      </Card>

      <section id="result" tabIndex={-1} aria-label="Result" aria-live="polite" className="min-w-0 outline-none">
        {result ? (
          <div className="grid gap-3">
            {result.ai === "ok" && <p className="m-0 text-sm">Filed and drafted with Claude, after the emergency rules ran.</p>}
            {result.ai === "limit" && <Alert variant="warning" className="mb-0">You&apos;ve reached today&apos;s limit of Claude requests on this demo, so this is the rules result.</Alert>}
            {result.ai === "error" && <Alert variant="warning" className="mb-0">{result.aiError}</Alert>}
            <TriageView
              email={result.email}
              triage={result.triage}
              now={Math.max(real, Date.parse(result.email.date))}
              item={item}
              status={status}
              mode="try"
              onDraft={(draft) => setItem({ ...item, draft })}
              onSend={(text) => setItem({ ...item, status: "replied", sentBody: text, sentAt: real })}
            />
          </div>
        ) : (
          <div className="rounded-lg border bg-white p-4">
            <h2 className="h5">The result shows here</h2>
            <p className="m-0 muted">Pick an example or write your own. Try tricking the emergency rules: “no smell of gas”, “flooded with emails”, “the fire alarm test is on Monday”.</p>
          </div>
        )}
      </section>
    </div>
  )
}
