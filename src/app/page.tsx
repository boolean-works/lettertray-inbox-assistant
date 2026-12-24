import Link from "next/link"
import { STAFF, type StaffId } from "@/content/agency"
import run from "@/content/sample-run.json"
import { clock } from "@/engine/time"
import type { RuleHit } from "@/engine/types"
import { Highlight } from "@/components/highlight"

const hero = run.hero

export default function Home() {
  const due = hero.sla.dueAt ? clock(Date.parse(hero.sla.dueAt)) : ""
  const first = hero.text.split("\n")[0]
  return (
    <>
      <section className="wrap grid items-center gap-10 py-10 lg:grid-cols-[1.05fr_1fr] lg:py-16 grid-min">
        <div className="grid gap-5">
          <p className="eyebrow m-0">Shared-inbox assistant for property managers</p>
          <h1 className="m-0" style={{ fontSize: "clamp(2.1rem, 5vw, 3.4rem)", lineHeight: 1.05, fontWeight: 800 }}>
            info@ sorted and answered in minutes, without reading every email.
          </h1>
          <p className="m-0 text-lg muted" style={{ maxWidth: "38rem" }}>
            Lettertray reads the shared inbox, catches emergencies with plain rules before any AI runs, files every email, works out the property and tenant,
            routes it to the right person with a reply timer, and drafts a reply that cites the agency&apos;s own policy. A person edits it and sends it.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/inbox" className="btn btn-primary btn-lg">
              Open the demo inbox
            </Link>
            <Link href="/try" className="btn btn-outline-primary btn-lg">
              Try your own email
            </Link>
          </div>
          <p className="m-0 text-sm muted">The demo is a fictional Brisbane property manager. No email is sent from it, and the AI path is labelled whenever it runs.</p>
        </div>

        <figure className="hero-card m-0 overflow-hidden rounded-2xl border bg-white" aria-label="Example: an emergency email as Lettertray shows it">
          <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3" style={{ background: "#fbe9e7" }}>
            <span className="cat cat-danger">Emergency</span>
            <span className="chip chip-soon">15 min to acknowledge</span>
            <span className="text-sm" style={{ color: "#6d1712" }}>
              Escalated at {clock(Date.parse(hero.received))}, before any AI ran
            </span>
          </div>
          <div className="grid gap-3 px-4 py-4">
            <div>
              <p className="m-0 font-semibold">{hero.subject}</p>
              <p className="m-0 text-sm muted">
                {hero.from} · {hero.property}
              </p>
            </div>
            <p className="m-0 mail-body text-sm">
              <Highlight text={first} hits={hero.hits as Pick<RuleHit, "label" | "match" | "tier" | "suppressed">[]} />
            </p>
            <dl className="m-0 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="muted">Routed to</dt>
                <dd className="m-0 font-semibold">
                  {STAFF[hero.assignee as StaffId].name}
                  <span className="font-normal muted">, copied to {hero.cc.map((c) => STAFF[c as StaffId].name.split(" ")[0]).join(", ")}</span>
                </dd>
              </div>
              <div>
                <dt className="muted">Acknowledge by</dt>
                <dd className="m-0 font-semibold">{due}</dd>
              </div>
            </dl>
            <div className="rounded-lg border p-3 text-sm" style={{ background: "#faf9fd" }}>
              <p className="eyebrow mb-1">Draft for a person to check</p>
              <p className="m-0 mail-body">{hero.draft.split("\n\n").slice(1, 3).join("\n\n")}</p>
            </div>
          </div>
          <figcaption className="visually-hidden">A real result from the rules on one of the sample emails.</figcaption>
        </figure>
      </section>

      <section className="border-t border-b bg-white" aria-labelledby="measured">
        <div className="wrap grid gap-6 py-10">
          <div className="grid gap-1">
            <h2 id="measured" className="m-0 h3">
              On the {run.emails} sample emails
            </h2>
            <p className="m-0 muted">
              Rules only, no AI. We wrote the emails, including ones meant to trip the rules, and our own label for each, so this shows the rules doing what they were
              designed to do, not a benchmark. <Link href="/how-it-works#measured">How it was measured</Link>, on {new Date(run.measured).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}.
            </p>
          </div>
          <dl className="m-0 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [`${run.danger.caught} of ${run.danger.labelled}`, `dangerous emails escalated at once, with ${run.danger.falseAlarms} false alarms`],
              [`${run.category.matched} of ${run.category.of}`, "filed the way we'd file them; the two misses are shown on How it works"],
              [`${run.drafts.citationsVerified} of ${run.drafts.citations}`, "policy citations in the drafts found word for word in the policy"],
              [`${run.triageMs.median} ms`, `median time to triage one email (${run.triageMs.where.split(",")[0]})`],
            ].map(([big, small]) => (
              <div key={big} className="flex flex-col rounded-lg border p-4" style={{ background: "#faf9fd" }}>
                <dt className="order-2 m-0 text-sm font-normal muted">{small}</dt>
                <dd className="m-0 mb-1" style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: "2rem", lineHeight: 1.1 }}>
                  {big}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="wrap grid gap-6 py-12" aria-labelledby="how">
        <h2 id="how" className="m-0 h3">
          What happens to each email
        </h2>
        <ol className="m-0 grid list-none gap-4 p-0 md:grid-cols-2 lg:grid-cols-5">
          {[
            ["Emergency rules first", "Gas, flooding, no power, a home that can't be locked, fire: plain rules that handle “no smell of gas” and “flooded with emails”. A danger escalates at once."],
            ["Filed", "Urgent or routine repair, rent, lease, complaint, spam or other. Rules when the AI is off; Claude when it's on, and Claude can't clear an emergency."],
            ["Who and where", "The sender is matched to the tenancy register, or the property is found in the text. The issue is pulled out in one line."],
            ["Routed, with a timer", "To the right person, with the agency's reply time running in Brisbane business hours. Emergencies run on the clock, day or night."],
            ["Drafted, then a person sends", "A reply that cites the agency's policy, with every quote checked. Money, fault and other people's details are flagged."],
          ].map(([title, text], i) => (
            <li key={title} className="rounded-lg border bg-white p-4">
              <p className="eyebrow mb-1">Step {i + 1}</p>
              <h3 className="h6">{title}</h3>
              <p className="m-0 text-sm muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="wrap grid gap-6 pb-6 lg:grid-cols-2 grid-min" aria-labelledby="guardrails">
        <div className="grid content-start gap-3">
          <h2 id="guardrails" className="m-0 h3">
            Guardrails
          </h2>
          <ul className="m-0 grid gap-2 ps-3">
            <li>Nothing is sent without a person. On a real mailbox, an approved reply is saved as a draft in Gmail or Outlook, and you send it from there.</li>
            <li>Emergencies are never left to the AI. The rules run first; the AI can add an alarm but never remove one.</li>
            <li>Every citation is checked against the policy text, and a quote that isn&apos;t there is marked for the person to fix.</li>
            <li>Queensland&apos;s emergency-repair list, entry rules and holidays were checked on official sources and are cited.</li>
            <li>Tenant data in the demo is fictional.</li>
          </ul>
        </div>
        <div className="grid content-start gap-3">
          <h2 className="m-0 h3">Connects to</h2>
          <p className="m-0">
            IMAP, Gmail and Outlook (Microsoft 365) inboxes, read-only, plus an on-call alert webhook. These are built against the official documentation and tested
            with stand-ins, but haven&apos;t been run against a real mailbox, so they&apos;re marked unverified. <Link href="/how-it-works#adapters">See the adapters</Link>.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/rules" className="btn btn-outline-primary">
              Test the emergency rules
            </Link>
            <Link href="/policy" className="btn btn-outline-secondary">
              Read the sample policy
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
