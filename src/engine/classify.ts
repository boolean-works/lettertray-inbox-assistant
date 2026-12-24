import { normalise } from "./emergency"
import type { Category, Emergency } from "./types"

/**
 * The rules classifier: the honest path when the AI is off, and the baseline the AI is compared with when it's on.
 * Each category has weighted phrases; the subject counts one and a half times. Emergency repairs found by the rule
 * check are always urgent repairs. Spam needs a sender who isn't a tenant, owner or the agency's own address.
 */

interface Term {
  re: RegExp
  w: number
}

const T = (re: RegExp, w: number): Term => ({ re, w })

export const TERMS: Record<Exclude<Category, "maintenance_urgent" | "general">, Term[]> = {
  maintenance_routine: [
    T(/\b(repair|repairs|fix|fixed|fixing|broken|broke|leak|leaks|leaking|leaky|drip|drips|dripping|faulty|not working|stopped working|isn't working|doesn't work|won't work|replace|replacement|maintenance|tradie|tradesperson|plumber|electrician|handyman|come and look|have a look)\b/g, 2),
    T(/\b(tap|taps|blind|blinds|curtain|curtains|door handle|handle|hinge|aircon|air ?con|air conditioner|air conditioning|split system|dishwasher|oven light|light globe|globes?|downlights?|ceiling fan|fan|garage door|garage remote|remote|fence|gate|gutters?|mould|mold|pests?|cockroach(es)?|ants|termites|smoke alarm|fly ?screens?|screen door|window latch|tiles?|grout|shower|drain|sink|benchtop|cupboard|carpet|washing machine|dryer|rangehood|exhaust fan|pool|pump|lawn|letterbox|power point|igniter|cistern|door|window)\b/g, 1.5),
    T(/\bsmoke alarm (is |keeps )?(beeping|chirping)\b/g, 3),
  ],
  rent: [
    T(/\brent\b/g, 3),
    T(/\b(payment|payments|paid|pay|paying|transfer|transferred|direct debit|bpay|deposit|deposited|receipt|receipts|ledger|arrears|behind|overdue|owing|owe|bank details|reference number|tenant ledger)\b/g, 1.5),
    T(/\b(hardship|struggling to pay|can't (afford|pay)|cannot (afford|pay)|payment plan|short this week|lost (my|his|her) job|rent increase|increase (the|our|my) rent|rent review)\b/g, 3),
  ],
  lease: [
    T(/\b(lease|leases|tenancy agreement|renew|renewal|renewing|extend the lease|lease extension|break lease|break the lease|breaking (the|my|our) lease|vacate|vacating|moving out|move out|notice to leave|notice of intention to leave|end of (my |the |our )?(lease|tenancy)|bond|bond refund|bond claim|exit inspection|exit condition|entry condition|condition report|sublet|subletting|new flatmate|add (a )?(tenant|flatmate|occupant)|remove (me|a tenant|my name)|application|applications|apply|applying|viewing|open home)\b/g, 3),
    T(/\b(pets?|dog|cat|routine inspection|inspection|keys? back|forwarding address|lease end|fixed term|periodic)\b/g, 1.5),
  ],
  complaint: [
    T(/\b(complain|complaint|complaints|unacceptable|disappointed|disappointing|frustrated|frustrating|fed up|not good enough|appalling|disgusted|disgraceful|rude|unprofessional|ignored|ignoring|still waiting|still not (fixed|done|sorted|resolved)|third time|fourth time|second time|again and again|chasing|escalate|ombudsman|tribunal|qcat|dispute resolution|not happy|very unhappy|poor service|no one (has )?(got back|replied|responded|called|come|turned up)|nobody (has )?(got back|replied|responded|came|come|called|turned up))\b/g, 3),
    T(/\b(weeks ago|months ago|a month ago|no response|no reply|heard nothing|neighbou?rs?|noise|noisy|loud music|parties|barking|harass|harassment|threatening)\b/g, 2),
  ],
  spam: [
    T(/\b(seo|search engine|rank(ing)? (#?1|first|higher|on google)|first page of google|backlinks?|guest post|web design|website redesign|marketing services|more leads|leads for your|grow your (business|agency|rent roll)|crypto|bitcoin|investment opportunity|unsubscribe|click here|limited time|act now|verify your (account|mailbox|email|bank details|details|identity)|(account|access) (has been |is )?(suspended|locked|deactivated)|will be forfeited|password (expires|expiry|will expire)|mailbox (is )?full|wire transfer|gift cards?|you('ve| have) won|claim your|exclusive offer|book a (call|demo)|reply stop)\b/g, 3),
    T(/https?:\/\//g, 0.75),
  ],
}

export interface Classified {
  category: Category
  scores: Partial<Record<Category, number>>
  reasons: string[]
}

export function classify(input: { subject: string; body: string; knownSender: boolean; emergency: Emergency; replyToMismatch?: boolean }): Classified {
  const subject = normalise(input.subject)
  const body = normalise(input.body)
  const scores: Partial<Record<Category, number>> = {}
  const matched: Partial<Record<Category, Set<string>>> = {}
  for (const [cat, terms] of Object.entries(TERMS) as [Category, Term[]][]) {
    if (cat === "spam" && input.knownSender) continue
    let score = 0
    const words = new Set<string>()
    for (const { re, w } of terms) {
      for (const [text, mult] of [[subject, 1.5], [body, 1]] as const) {
        for (const m of text.matchAll(new RegExp(re.source, "g"))) {
          score += w * mult
          if (!m[0].startsWith("http")) words.add(m[0])
        }
      }
    }
    if (cat === "spam" && input.replyToMismatch) {
      score += 2
      words.add("reply-to differs from sender")
    }
    if (score > 0) {
      scores[cat] = Math.round(score * 10) / 10
      matched[cat] = words
    }
  }

  const reasons: string[] = []
  const urgent = input.emergency.hits.filter((h) => !h.suppressed)
  if (urgent.length) {
    reasons.push(`Emergency rule: ${urgent.map((h) => `${h.label.toLowerCase()} ("${h.match}")`).join(", ")}`)
    return { category: "maintenance_urgent", scores, reasons }
  }

  // Complaints usually mention the repair they're about; a complaint outweighs it when it's strong enough.
  const ranked = (Object.entries(scores) as [Category, number][]).sort((a, b) => b[1] - a[1] || order(a[0]) - order(b[0]))
  let [top, topScore] = ranked[0] ?? ["general", 0]
  if (scores.complaint && scores.complaint >= 5 && top !== "complaint" && scores.complaint >= (scores[top] ?? 0) * 0.6) {
    top = "complaint"
    topScore = scores.complaint
  }
  if (!input.knownSender && (scores.spam ?? 0) >= 4.5 && top !== "spam" && (scores.spam ?? 0) >= topScore * 0.5) {
    top = "spam"
    topScore = scores.spam ?? 0
  }
  if (topScore < 3) {
    reasons.push(ranked.length ? `Weak signal (best: ${label(ranked[0][0])} ${ranked[0][1]}), filed as other` : "No category words found, filed as other")
    return { category: "general", scores, reasons }
  }
  const words = [...(matched[top] ?? [])].slice(0, 5)
  const next = ranked.find(([c]) => c !== top)
  reasons.push(`${label(top)} words: ${words.map((w) => `"${w}"`).join(", ")} (score ${topScore}${next ? `, next ${label(next[0]).toLowerCase()} ${next[1]}` : ""})`)
  return { category: top, scores, reasons }
}

function order(c: Category): number {
  return ["complaint", "rent", "lease", "maintenance_routine", "spam", "general"].indexOf(c)
}

function label(c: Category): string {
  return { maintenance_urgent: "Urgent repair", maintenance_routine: "Repair", rent: "Rent", lease: "Lease", complaint: "Complaint", spam: "Spam", general: "Other" }[c]
}
