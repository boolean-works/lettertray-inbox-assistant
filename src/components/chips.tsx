import { CATEGORY_LABEL, type Triage } from "@/engine/types"
import { CHIP, type SlaView } from "@/lib/sla"

export function CategoryChip({ triage }: { triage: Triage }) {
  if (triage.emergency.escalate) return <span className="cat cat-danger">Emergency</span>
  return <span className={`cat cat-${triage.category}`}>{CATEGORY_LABEL[triage.category]}</span>
}

export function SlaChip({ view }: { view: SlaView }) {
  return (
    <span className={`chip ${CHIP[view.kind]}`}>
      <span className="visually-hidden">Reply timer: </span>
      {view.text}
    </span>
  )
}
