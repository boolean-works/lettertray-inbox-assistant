import { ON_CALL, STAFF, propertyById, type StaffId } from "@/content/agency"
import { addBusinessMinutes, isBusinessTime } from "./time"
import type { Category, Emergency, Extracted, Route, Sla } from "./types"

/**
 * Who gets it, and how long they have. These are Brushbox's own service levels (a sample agency policy), not legal
 * deadlines: an emergency is acknowledged within 15 minutes around the clock; everything else counts business hours.
 */
export interface SlaPolicy {
  key: string
  label: string
  minutes: number | null
  businessHours: boolean
}

export const SLA: Record<string, SlaPolicy> = {
  emergency: { key: "emergency", label: "Emergency: acknowledge within 15 minutes, any time", minutes: 15, businessHours: false },
  maintenance_urgent: { key: "maintenance_urgent", label: "Urgent repair: reply within 2 business hours", minutes: 120, businessHours: true },
  complaint: { key: "complaint", label: "Complaint: acknowledge within 4 business hours", minutes: 240, businessHours: true },
  maintenance_routine: { key: "maintenance_routine", label: "Routine repair: reply within 1 business day", minutes: 510, businessHours: true },
  rent: { key: "rent", label: "Rent: reply within 1 business day", minutes: 510, businessHours: true },
  lease: { key: "lease", label: "Lease: reply within 1 business day", minutes: 510, businessHours: true },
  general: { key: "general", label: "Other: reply within 2 business days", minutes: 1020, businessHours: true },
  spam: { key: "spam", label: "Spam: no reply, check and delete", minutes: null, businessHours: false },
}

export function slaFor(category: Category, emergency: Emergency, received: number): Sla {
  const policy = emergency.escalate ? SLA.emergency : SLA[category]
  const startedAt = new Date(received).toISOString()
  if (policy.minutes === null) return { label: policy.label, minutes: null, businessHours: false, startedAt, dueAt: null }
  const due = policy.businessHours ? addBusinessMinutes(received, policy.minutes) : received + policy.minutes * 60_000
  return { label: policy.label, minutes: policy.minutes, businessHours: policy.businessHours, startedAt, dueAt: new Date(due).toISOString() }
}

export function route(category: Category, emergency: Emergency, extracted: Extracted, received: number): Route {
  const property = propertyById(extracted.property?.id)
  const manager: StaffId | null = property?.manager ?? null
  const unknown = !extracted.tenant && !extracted.owner ? " The sender isn't on file, so confirm the property first." : ""
  if (emergency.escalate) {
    const open = isBusinessTime(received)
    const who: StaffId = open ? (manager ?? "mia") : ON_CALL
    const cc = (["mia", ...(manager && manager !== who ? [manager] : [])] as StaffId[]).filter((x) => x !== who)
    return {
      assignee: who,
      cc,
      reason: `${open ? "Emergency in business hours: the property manager" : "Emergency after hours: this week's on-call manager"}, with maintenance copied.${unknown}`,
    }
  }
  switch (category) {
    case "maintenance_urgent":
    case "maintenance_routine":
      return { assignee: "mia", cc: manager ? [manager] : [], reason: `Repairs go to the maintenance coordinator${manager ? `, with ${STAFF[manager].name.split(" ")[0]} copied as property manager` : ""}.${unknown}` }
    case "rent":
      return { assignee: "josh", cc: manager ? [manager] : [], reason: `Rent goes to accounts.${unknown}` }
    case "lease":
      return { assignee: "leila", cc: manager ? [manager] : [], reason: `Leases, renewals, moving out and bonds go to leasing.${unknown}` }
    case "complaint":
      return { assignee: "hannah", cc: manager ? [manager] : [], reason: `Complaints go to the principal, with the property manager copied.${unknown}` }
    case "spam":
      return { assignee: "desk", cc: [], reason: "Looks like spam: the front desk checks it and deletes it. Nothing is replied to." }
    default:
      return manager
        ? { assignee: manager, cc: [], reason: "Other mail about a managed property goes to its property manager." }
        : { assignee: "desk", cc: [], reason: "Other mail with no property found goes to the front desk." }
  }
}
