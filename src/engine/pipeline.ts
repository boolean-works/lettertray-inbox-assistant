import { AGENCY, findOwnerByEmail, findTenantByEmail } from "@/content/agency"
import { classify } from "./classify"
import { detect } from "./emergency"
import { extract } from "./extract"
import { ownWords } from "./parse"
import { route, slaFor } from "./route"
import { templateDraft } from "./templates"
import type { Email, Triage } from "./types"

/**
 * The rules path, in order: emergency rules first (before anything else, and before any AI), then category, then who
 * it's from and what it's about, then routing, the SLA timer and a template draft. Pure and synchronous, so the same
 * code runs in the browser for the demo inbox, on the server for the API, and in the tests.
 */
export function triageRules(email: Email): Triage {
  const started = performance.now()
  const body = ownWords(email.text)
  const emergency = detect(email.subject, body)
  const knownSender = Boolean(findTenantByEmail(email.from.address) || findOwnerByEmail(email.from.address).length || email.from.address === AGENCY.inbox)
  const replyToMismatch = Boolean(email.replyTo && domain(email.replyTo) !== domain(email.from.address))
  const { category, scores, reasons } = classify({ subject: email.subject, body, knownSender, emergency, replyToMismatch })
  const extracted = extract(email, body, category, emergency)
  const received = Date.parse(email.date)
  const r = route(category, emergency, extracted, received)
  const sla = slaFor(category, emergency, received)
  const draft = templateDraft({ email, category, emergency, extracted, route: r })
  const suppressed = emergency.hits.filter((h) => h.suppressed)
  if (suppressed.length) {
    reasons.push(`Mentioned but not escalated: ${suppressed.map((h) => `${h.label.toLowerCase()} ("${h.match}", ${h.suppressed === "negated" ? "negated" : "reported as fixed"})`).join(", ")}`)
  }
  if (emergency.escalate) reasons.unshift("Escalated at once by the emergency rules, before any AI ran.")
  return {
    emailId: email.id,
    category,
    categorySource: "rules",
    rulesCategory: category,
    scores,
    reasons,
    emergency,
    extracted,
    route: r,
    sla,
    draft,
    ms: Math.round((performance.now() - started) * 100) / 100,
  }
}

function domain(address: string): string {
  return address.split("@")[1]?.toLowerCase() ?? ""
}
