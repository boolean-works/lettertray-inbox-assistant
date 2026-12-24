"use client"

import { useDeferredValue, useMemo, useState } from "react"
import Button from "react-bootstrap/Button"
import Form from "react-bootstrap/Form"
import { detect } from "@/engine/emergency"
import { Highlight } from "./highlight"

const TRIES = [
  "There's a strong smell of gas in the kitchen",
  "No smell of gas since the plumber came",
  "Sorry to flood your inbox with questions",
  "The fire alarm test is on Monday",
  "Water pouring through the ceiling in the bathroom",
  "The back door won't lock after the break-in",
  "The power went out last night but it's back on now",
  "The dishwasher door won't latch",
]

export function RuleTester() {
  const [text, setText] = useState(TRIES[0])
  const deferred = useDeferredValue(text)
  const result = useMemo(() => detect("", deferred), [deferred])
  const verdict = result.escalate ? "Danger: escalates at once" : result.emergencyRepair ? "Emergency repair: urgent queue" : "No emergency"
  return (
    <div className="grid gap-3 rounded-lg border bg-white p-3 lg:grid-cols-2 grid-min">
      <div className="grid content-start gap-2">
        <Form.Group controlId="rule-text">
          <Form.Label>Email text</Form.Label>
          <Form.Control as="textarea" rows={4} value={text} onChange={(e) => setText(e.target.value)} />
        </Form.Group>
        <div className="flex flex-wrap gap-2">
          {TRIES.map((t) => (
            <Button key={t} size="sm" variant="outline-secondary" onClick={() => setText(t)}>
              {t.length > 34 ? `${t.slice(0, 33)}…` : t}
            </Button>
          ))}
        </div>
      </div>
      <div className="grid content-start gap-2" aria-live="polite">
        <p className={`m-0 font-semibold ${result.escalate ? "text-poinciana" : ""}`} data-testid="verdict">
          {verdict}
        </p>
        <p className="m-0 mail-body rounded-lg border p-2" style={{ background: "#faf9fd" }}>
          <Highlight text={deferred} hits={result.hits} />
        </p>
        {result.hits.length > 0 ? (
          <ul className="m-0 ps-3 text-sm">
            {result.hits.map((h, k) => (
              <li key={k}>
                {h.label} (“{h.match}”): {h.suppressed === "negated" ? "negated, so not counted" : h.suppressed === "resolved" ? "already fixed, so not counted" : h.tier === "danger" ? "danger" : "emergency repair"}
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-sm muted">No rule matched.</p>
        )}
      </div>
    </div>
  )
}
