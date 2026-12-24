/**
 * The numbers on the landing page and /how-it-works come from this run and nowhere else.
 * It parses the 33 sample .eml files and runs the rules pipeline on each, then compares the result with our own
 * label for each email. We wrote the emails, the labels and the rules, so this shows the rules work on the cases
 * we designed (including ones written to trip them), not how they'd do on a real agency's inbox.
 *
 *   pnpm sample-run
 */
import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import labels from "../src/content/sample-labels.json"
import { parseEmail } from "../src/engine/parse"
import { triageRules } from "../src/engine/pipeline"
import { detect } from "../src/engine/emergency"
import type { Email, Triage } from "../src/engine/types"

const dir = join(import.meta.dirname, "..", "public", "samples", "inbox")
const L = labels as Record<string, { category: string; danger: boolean; property: string | null; arrives: string }>
const ids = Object.keys(L)

const rows: { id: string; email: Email; t: Triage; label: (typeof L)[string] }[] = []
const times: number[] = []
for (const id of ids) {
  const email = await parseEmail(readFileSync(join(dir, `${id}.eml`)), id)
  // Time the pipeline 25 times per email; keep the median.
  const runs: number[] = []
  let t = triageRules(email)
  for (let i = 0; i < 25; i++) {
    const s = performance.now()
    t = triageRules(email)
    runs.push(performance.now() - s)
  }
  runs.sort((a, b) => a - b)
  times.push(runs[12])
  rows.push({ id, email, t, label: L[id] })
}
times.sort((a, b) => a - b)

const danger = rows.filter((r) => r.label.danger)
const escalated = rows.filter((r) => r.t.emergency.escalate)
const misses = rows.filter((r) => r.t.category !== r.label.category)
const withProperty = rows.filter((r) => r.label.property)
const citations = rows.flatMap((r) => r.t.draft?.citations ?? [])
const suppressed = rows.filter((r) => r.t.emergency.hits.some((h) => h.suppressed))

const heroRow = rows.find((r) => r.id === "29-water-ceiling")!
const hero = {
  from: heroRow.email.from.name,
  subject: heroRow.email.subject,
  received: heroRow.email.date,
  text: heroRow.email.text,
  // Matched in the subject by the pipeline; scanned again on the body so the landing page can mark the words where they appear.
  hits: detect("", heroRow.email.text).hits.filter((h) => !h.suppressed).map((h) => ({ label: h.label, match: h.match, tier: h.tier, suppressed: null })),
  assignee: heroRow.t.route.assignee,
  cc: heroRow.t.route.cc,
  property: heroRow.t.extracted.property?.label ?? null,
  sla: heroRow.t.sla,
  draft: heroRow.t.draft?.body ?? "",
}

const out = {
  hero,
  measured: "2026-12-24",
  how: "scripts/sample-run.ts: the 33 sample emails parsed from .eml and run through the rules pipeline (no AI), compared with our own label for each. We wrote the emails, the labels and the rules.",
  emails: rows.length,
  arriveDuringDemo: rows.filter((r) => r.label.arrives > "2027-02-08T23:40:00.000Z").length,
  danger: { labelled: danger.length, escalated: escalated.length, caught: danger.filter((r) => r.t.emergency.escalate).length, falseAlarms: escalated.filter((r) => !r.label.danger).length },
  emergencyRepairsNotDanger: rows.filter((r) => r.t.emergency.emergencyRepair && !r.t.emergency.escalate).length,
  mentionedNotEscalated: suppressed.map((r) => ({ id: r.id, subject: r.email.subject, what: r.t.emergency.hits.filter((h) => h.suppressed).map((h) => `${h.label} ("${h.match}", ${h.suppressed})`) })),
  category: {
    matched: rows.length - misses.length,
    of: rows.length,
    misses: misses.map((r) => ({ id: r.id, subject: r.email.subject, rules: r.t.category, label: r.label.category })),
  },
  propertyFound: { matched: withProperty.filter((r) => r.t.extracted.property?.id === r.label.property).length, of: withProperty.length, byText: rows.filter((r) => r.t.extracted.matchedBy === "text").length },
  byCategory: Object.fromEntries(
    ["maintenance_urgent", "maintenance_routine", "rent", "lease", "complaint", "spam", "general"].map((c) => [c, rows.filter((r) => r.t.category === c).length]),
  ),
  drafts: { written: rows.filter((r) => r.t.draft).length, citations: citations.length, citationsVerified: citations.filter((c) => c.verified).length, flagged: rows.filter((r) => r.t.draft?.flags.length).length },
  triageMs: { median: Math.round(times[Math.floor(times.length / 2)] * 100) / 100, max: Math.round(times[times.length - 1] * 100) / 100, where: `Node ${process.versions.node.split(".")[0]} on a MacBook, median of 25 runs per email` },
}
writeFileSync(join(import.meta.dirname, "..", "src", "content", "sample-run.json"), `${JSON.stringify(out, null, 2)}\n`)
console.log(JSON.stringify({ ...out, mentionedNotEscalated: out.mentionedNotEscalated.length, category: { ...out.category, misses: out.category.misses.map((m) => m.id) } }, null, 1))
