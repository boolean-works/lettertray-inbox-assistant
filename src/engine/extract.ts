import { PROPERTIES, findOwnerByEmail, findTenantByEmail, type Property } from "@/content/agency"
import { normalise } from "./emergency"
import { TERMS } from "./classify"
import type { Category, Email, Emergency, Extracted } from "./types"

/**
 * Who sent it, which property it's about, and what the issue is. The sender's address is matched against the tenancy
 * register first; if it isn't on file, the text is searched for a property's words ("unit 3 ashgrove"). A suburb on
 * its own is only enough when the agency manages one property there.
 */
export function extract(email: Email, body: string, category: Category, emergency: Emergency): Extracted {
  const issue = findIssue(email.subject, body, category, emergency)
  const byTenant = findTenantByEmail(email.from.address)
  if (byTenant) {
    return {
      tenant: { id: byTenant.tenant.id, name: byTenant.tenant.name },
      property: { id: byTenant.property.id, label: byTenant.property.label },
      owner: null,
      issue,
      matchedBy: "sender",
    }
  }
  const owned = findOwnerByEmail(email.from.address)
  if (owned.length) {
    const p = owned.length === 1 ? owned[0] : propertyInText(`${email.subject} ${body}`, owned)
    return { tenant: null, property: p ? { id: p.id, label: p.label } : null, owner: owned[0].owner.name, issue, matchedBy: "owner" }
  }
  const p = propertyInText(`${email.subject} ${body}`, PROPERTIES)
  return { tenant: null, property: p ? { id: p.id, label: p.label } : null, owner: null, issue, matchedBy: p ? "text" : "none" }
}

export function propertyInText(text: string, among: Property[]): Property | null {
  const t = normalise(text)
  const scored = among
    .map((p) => {
      let score = 0
      for (const alias of p.aliases) if (new RegExp(`\\b${alias.replace(/ /g, "\\s+")}\\b`).test(t)) score += alias.split(" ").length + 1
      if (t.includes(p.id.toLowerCase())) score += 5
      if (new RegExp(`\\b${p.suburb.toLowerCase()}\\b`).test(t)) score += 1
      return { p, score }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
  if (!scored.length) return null
  if (scored[1] && scored[1].score === scored[0].score) return null
  // A suburb alone (score 1) only counts if no other property shares it.
  if (scored[0].score === 1 && among.filter((p) => p.suburb === scored[0].p.suburb).length > 1) return null
  return scored[0].p
}

const ISSUE_MAX = 160

/** One sentence that says what's wrong: the emergency sentence, else the sentence with the most category words. */
export function findIssue(subject: string, body: string, category: Category, emergency: Emergency): string {
  const sentences = body
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 8 && !/^(hi|hello|hey|dear|good (morning|afternoon|evening)|thanks|thank you|cheers|regards|kind regards)\b/i.test(s))
  const hit = emergency.hits.find((h) => !h.suppressed)
  if (hit) {
    const s = sentences.find((x) => normalise(x).includes(hit.match))
    if (s) return clip(s)
  }
  const terms = category in TERMS ? TERMS[category as keyof typeof TERMS] : []
  let best: { s: string; score: number } | null = null
  for (const s of sentences) {
    const n = normalise(s)
    const score = terms.reduce((acc, { re, w }) => acc + [...n.matchAll(new RegExp(re.source, "g"))].length * w, 0)
    if (score > 0 && (!best || score > best.score)) best = { s, score }
  }
  return clip(best?.s ?? (subject || sentences[0] || "(no text)"))
}

function clip(s: string): string {
  const one = s.replace(/\s+/g, " ").trim()
  return one.length > ISSUE_MAX ? `${one.slice(0, ISSUE_MAX - 1).replace(/\s+\S*$/, "")}…` : one
}
