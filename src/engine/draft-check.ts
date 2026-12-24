import { AGENCY, PROPERTIES, REPAIRERS } from "@/content/agency"

/**
 * Checks on a reply before a person sends it. Nothing is blocked: each flag tells the sender what to look at. The
 * same checks run on template drafts, Claude drafts and the person's own edits.
 */
export interface Flag {
  kind: "money" | "fault" | "legal" | "privacy" | "promise" | "placeholder" | "empty"
  text: string
}

const MONEY = /\b(refund(?! request)|refunds|compensat\w*|rent (reduction|relief|abatement|free)|reduce (your|the) rent|waive\w*|free (of charge|week|rent)|credit (your|the) (account|ledger)|reimburse\w*|we will pay|we'll pay|cover the cost)\b/i
const FAULT = /\b(our fault|we were negligent|negligen\w*|we admit|we accept (full )?(responsibility|liability)|liable)\b/i
const LEGAL = /\b(you are (legally )?entitled|the law (says|requires)|legally (required|obliged)|under the act you|you have no right|illegal|we will take (legal )?action|terminate your (lease|tenancy)|evict\w*|notice to remedy)\b/i
const PROMISE = /\b(today|tonight|within the hour|in an hour|guarantee\w*|definitely (be|come)|first thing tomorrow)\b/i
const PLACEHOLDER = /\{[a-z_]+\}|\[(name|tenant|property|date|time|xx+)\]|XX+/i

const OK_PHONES = new Set([AGENCY.phone, AGENCY.afterHours, ...REPAIRERS.map((r) => r.phone), "000"].map(digits))
const PHONE = /(\+?61\s?|\(?0\d\)?[\s-]?)\d{4}[\s-]?\d{4}\b|\b04\d{2}[\s-]?\d{3}[\s-]?\d{3}\b/g
const EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi

function digits(s: string) {
  return s.replace(/\D/g, "")
}

export function checkDraft(body: string, recipient?: { email?: string; mobile?: string; names?: string[] }): Flag[] {
  const flags: Flag[] = []
  if (body.trim().length < 20) flags.push({ kind: "empty", text: "The reply is empty or very short." })
  const m = MONEY.exec(body)
  if (m) flags.push({ kind: "money", text: `Mentions money ("${m[0]}"). Only offer what the owner has approved.` })
  const f = FAULT.exec(body)
  if (f) flags.push({ kind: "fault", text: `Admits fault ("${f[0]}"). Check with the principal before sending.` })
  const l = LEGAL.exec(body)
  if (l) flags.push({ kind: "legal", text: `Sounds like legal advice or a legal step ("${l[0]}"). Check it before sending.` })
  const p = PROMISE.exec(body)
  if (p) flags.push({ kind: "promise", text: `Promises a time ("${p[0]}"). Make sure someone can keep it.` })
  const ph = PLACEHOLDER.exec(body)
  if (ph) flags.push({ kind: "placeholder", text: `Has a placeholder left in it ("${ph[0]}").` })
  const allowedEmails = new Set([AGENCY.inbox, recipient?.email].filter(Boolean).map((x) => x!.toLowerCase()))
  const others = PROPERTIES.flatMap((pr) => pr.tenants.map((t) => t.name)).filter((n) => !recipient?.names?.includes(n))
  for (const e of body.match(EMAIL) ?? []) {
    if (!allowedEmails.has(e.toLowerCase())) flags.push({ kind: "privacy", text: `Includes an email address (${e}) that isn't the agency's or the tenant's.` })
  }
  for (const phone of body.match(PHONE) ?? []) {
    const d = digits(phone)
    if (!OK_PHONES.has(d) && d !== digits(recipient?.mobile ?? "")) flags.push({ kind: "privacy", text: `Includes a phone number (${phone.trim()}) that isn't the agency's or a nominated repairer's.` })
  }
  for (const name of others) {
    if (new RegExp(`\\b${name}\\b`, "i").test(body)) flags.push({ kind: "privacy", text: `Names another tenant (${name}).` })
  }
  return flags
}
