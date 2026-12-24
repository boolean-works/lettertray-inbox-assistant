import { locate } from "@/engine/emergency"
import type { RuleHit } from "@/engine/types"

/** Text with emergency-rule matches marked: red for a danger, amber for an emergency repair, struck through if negated or fixed. */
/** `annotate` adds the rule name for screen readers; off in headings, where it would garble the subject. */
export function Highlight({ text, hits, annotate = true }: { text: string; hits: Pick<RuleHit, "label" | "match" | "tier" | "suppressed">[]; annotate?: boolean }) {
  const ranges: { start: number; end: number; cls: string; title: string }[] = []
  for (const h of hits) {
    const r = locate(text, h.match)
    if (!r || ranges.some((x) => r.start < x.end && x.start < r.end)) continue
    const cls = h.suppressed ? "hit hit-off" : h.tier === "danger" ? "hit hit-danger" : "hit"
    ranges.push({ ...r, cls, title: `${h.label}${h.suppressed === "negated" ? ": negated, not counted" : h.suppressed === "resolved" ? ": already fixed, not counted" : ""}` })
  }
  ranges.sort((a, b) => a.start - b.start)
  const out: React.ReactNode[] = []
  let i = 0
  for (const r of ranges) {
    out.push(text.slice(i, r.start))
    out.push(
      <mark key={r.start} className={r.cls} title={r.title}>
        {text.slice(r.start, r.end)}
        {annotate && <span className="visually-hidden"> ({r.title})</span>}
      </mark>,
    )
    i = r.end
  }
  out.push(text.slice(i))
  return <>{out}</>
}
