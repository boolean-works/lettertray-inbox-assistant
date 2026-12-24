import type { Metadata } from "next"
import Link from "next/link"
import { ON_CALL, STAFF } from "@/content/agency"
import { HOLIDAYS } from "@/content/holidays"
import { RULES } from "@/engine/emergency"
import { SLA } from "@/engine/route"
import { RuleTester } from "@/components/rule-tester"

export const metadata: Metadata = {
  title: "Emergency rules",
  description: "The plain rules that catch emergencies before any AI runs, a live tester, and the routing and reply times the sample agency uses.",
}

const ROUTING: [string, string][] = [
  ["Emergency, business hours", "The property's manager, with maintenance copied"],
  ["Emergency, after hours", `This week's on-call manager (${STAFF[ON_CALL].name}), with maintenance copied`],
  ["Urgent or routine repair", `${STAFF.mia.name} (maintenance), property manager copied`],
  ["Rent", `${STAFF.josh.name} (accounts)`],
  ["Lease, bond, moving out", `${STAFF.leila.name} (leasing)`],
  ["Complaint", `${STAFF.hannah.name} (principal), property manager copied`],
  ["Other", "The property's manager, or the front desk if no property is found"],
  ["Spam", "The front desk, to check and delete. No reply."],
]

function dateLabel(d: string) {
  return new Date(`${d}T00:00:00Z`).toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })
}

export default function RulesPage() {
  const danger = RULES.filter((r) => r.tier === "danger")
  const urgent = RULES.filter((r) => r.tier === "urgent")
  const seen = new Set<string>()
  const uniq = (list: typeof RULES) => list.filter((r) => (seen.has(r.label) ? false : (seen.add(r.label), true)))
  return (
    <div className="wrap grid gap-8 py-8">
      <div className="grid gap-2">
        <h1 className="m-0 h2">Emergency rules</h1>
        <p className="m-0 muted" style={{ maxWidth: "52rem" }}>
          These run on every email before anything else, AI included. They&apos;re plain pattern rules, so the same email always gets the same answer and you can see
          exactly which words set them off. A <strong>danger</strong> escalates at once to whoever is responsible right now. An <strong>emergency repair</strong> (the
          list in s 214 of the Queensland tenancy Act) goes to the urgent queue. Words that are negated (“no smell of gas”) or already fixed (“it&apos;s fixed now”)
          are shown but never escalate.
        </p>
      </div>

      <section aria-labelledby="tester" className="grid gap-3">
        <h2 id="tester" className="m-0 h4">
          Try the rules
        </h2>
        <RuleTester />
      </section>

      <section aria-labelledby="list" className="grid gap-3">
        <h2 id="list" className="m-0 h4">
          What they look for
        </h2>
        <div className="grid gap-4 lg:grid-cols-2 grid-min">
          {[
            ["Danger: escalate at once", uniq(danger), "danger"],
            ["Emergency repair: urgent queue", uniq(urgent), "urgent"],
          ].map(([title, list, tier]) => (
            <div key={title as string} className="rounded-lg border bg-white">
              <h3 className={`h6 m-0 border-b px-3 py-2 ${tier === "danger" ? "text-poinciana" : ""}`}>{title as string}</h3>
              <ul className="m-0 list-none p-0">
                {(list as typeof RULES).map((r) => (
                  <li key={r.id} className="border-b px-3 py-2 last:border-0">
                    <span className="font-semibold">{r.label}</span>
                    <span className="block text-sm muted">s 214: {r.act}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="m-0 text-sm muted">
          The s 214 wording is summarised; the full list is in the Act (see <Link href="/how-it-works#sources">sources</Link>). Smoke alarms are on the RTA&apos;s
          emergency repairs list. Whether a repair is “serious” is still a person&apos;s call: the rules make sure a person looks at it first.
        </p>
      </section>

      <section aria-labelledby="routing" className="grid gap-4 lg:grid-cols-2 grid-min">
        <div className="grid content-start gap-2">
          <h2 id="routing" className="m-0 h4">
            Who gets it
          </h2>
          <div className="scroll-x rounded-lg border bg-white" tabIndex={0} role="region" aria-label="Routing table">
            <table className="table m-0 align-middle">
              <thead>
                <tr>
                  <th scope="col">Email</th>
                  <th scope="col">Goes to</th>
                </tr>
              </thead>
              <tbody>
                {ROUTING.map(([a, b]) => (
                  <tr key={a}>
                    <td>{a}</td>
                    <td>{b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="grid content-start gap-2">
          <h2 className="m-0 h4">Reply times</h2>
          <div className="scroll-x rounded-lg border bg-white" tabIndex={0} role="region" aria-label="Reply times">
            <table className="table m-0 align-middle">
              <thead>
                <tr>
                  <th scope="col">Email</th>
                  <th scope="col">Reply within</th>
                </tr>
              </thead>
              <tbody>
                {Object.values(SLA).map((s) => (
                  <tr key={s.key}>
                    <td>{s.label.split(":")[0]}</td>
                    <td>{s.label.split(": ")[1]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="m-0 text-sm muted">
            These are the sample agency&apos;s own service levels, not legal deadlines. Business hours are Monday to Friday, 8:30 am to 5:00 pm Brisbane time (UTC+10 all
            year; Queensland has no daylight saving), excluding Queensland public holidays.
          </p>
        </div>
      </section>

      <section aria-labelledby="holidays" className="grid gap-2">
        <h2 id="holidays" className="m-0 h4">
          Public holidays counted (2027)
        </h2>
        <ul className="m-0 grid list-none gap-x-6 gap-y-1 p-0 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {HOLIDAYS.map((h) => (
            <li key={h.date}>
              <span className="mono">{dateLabel(h.date)}</span> {h.name}
            </li>
          ))}
        </ul>
        <p className="m-0 text-sm muted">From qld.gov.au, read 24 Dec 2026. The Royal Queensland Show holiday applies to the Brisbane area, where the sample agency is.</p>
      </section>
    </div>
  )
}
