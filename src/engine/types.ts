import type { StaffId } from "@/content/agency"

export const CATEGORIES = ["maintenance_urgent", "maintenance_routine", "rent", "lease", "complaint", "spam", "general"] as const
export type Category = (typeof CATEGORIES)[number]

export const CATEGORY_LABEL: Record<Category, string> = {
  maintenance_urgent: "Urgent repair",
  maintenance_routine: "Routine repair",
  rent: "Rent",
  lease: "Lease",
  complaint: "Complaint",
  spam: "Spam",
  general: "Other",
}

/** A parsed email. `text` is the plain-text body (HTML-only mail is converted). */
export interface Email {
  id: string
  messageId: string | null
  from: { name: string; address: string }
  to: string
  replyTo: string | null
  subject: string
  date: string
  text: string
  attachments: { filename: string; mimeType: string; size: number }[]
}

export interface RuleHit {
  rule: string
  label: string
  /** "danger" escalates at once; "urgent" is an emergency repair that isn't a danger to people right now. */
  tier: "danger" | "urgent"
  /** The words in the email that matched, and where. */
  match: string
  index: number
  /** Matched but switched off by a negation ("no smell of gas") or "it's fixed now". Shown, never escalated. */
  suppressed: null | "negated" | "resolved"
}

export interface Emergency {
  /** True when a danger rule fired (or the AI flagged a possible emergency the rules missed). Escalates at once. */
  escalate: boolean
  /** An emergency repair under the Act (s 214), danger or not. */
  emergencyRepair: boolean
  hits: RuleHit[]
  aiFlag: string | null
}

export interface Extracted {
  tenant: { id: string; name: string } | null
  property: { id: string; label: string } | null
  owner: string | null
  issue: string
  matchedBy: "sender" | "owner" | "text" | "none"
}

export interface Route {
  assignee: StaffId
  cc: StaffId[]
  reason: string
}

export interface Sla {
  label: string
  minutes: number | null
  businessHours: boolean
  startedAt: string
  dueAt: string | null
}

export interface Citation {
  section: string
  quote: string
  verified: boolean
}

export interface Draft {
  body: string
  citations: Citation[]
  source: "template" | "claude"
  model?: string
  flags: { kind: string; text: string }[]
  note: string | null
}

export interface Triage {
  emailId: string
  category: Category
  categorySource: "rules" | "claude"
  rulesCategory: Category
  scores: Partial<Record<Category, number>>
  reasons: string[]
  emergency: Emergency
  extracted: Extracted
  route: Route
  sla: Sla
  draft: Draft | null
  ms: number
}
