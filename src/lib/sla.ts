import { businessMinutesBetween, span } from "@/engine/time"
import type { Sla } from "@/engine/types"

export type SlaKind = "overdue" | "soon" | "ok" | "met" | "missed" | "none"

export interface SlaView {
  kind: SlaKind
  text: string
  /** Share of the allowed time used, 0 to 1 (open items only). */
  used: number
}

/** Where an SLA timer stands at `now` (or when the reply went out). Business-hours timers only count open hours. */
export function slaView(sla: Sla, now: number, sentAt?: number): SlaView {
  if (!sla.dueAt || sla.minutes === null) return { kind: "none", text: "No SLA", used: 0 }
  const due = Date.parse(sla.dueAt)
  const left = (t: number) => (sla.businessHours ? businessMinutesBetween(t, due) : Math.round((due - t) / 60_000))
  if (sentAt !== undefined) {
    const l = left(sentAt)
    return l >= 0 ? { kind: "met", text: `Met, ${span(l)} to spare`, used: 1 } : { kind: "missed", text: `Missed by ${span(-l)}`, used: 1 }
  }
  const l = left(now)
  const used = Math.min(1, Math.max(0, 1 - l / sla.minutes))
  if (l < 0) return { kind: "overdue", text: `Overdue ${span(-l)}`, used: 1 }
  if (l <= Math.max(5, sla.minutes * 0.25)) return { kind: "soon", text: `${span(l)} left`, used }
  return { kind: "ok", text: `${span(l)} left`, used }
}

export const CHIP: Record<SlaKind, string> = { overdue: "chip-overdue", soon: "chip-soon", ok: "chip-ok", met: "chip-ok", missed: "chip-overdue", none: "chip-none" }
