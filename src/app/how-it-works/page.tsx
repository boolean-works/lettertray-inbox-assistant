import type { Metadata } from "next"
import Link from "next/link"
import { CATEGORY_LABEL, type Category } from "@/engine/types"
import run from "@/content/sample-run.json"
import { CHECKED, SOURCES } from "@/content/sources"

export const metadata: Metadata = {
  title: "How it works",
  description: "Lettertray's pipeline, how the sample results were measured, the inbox adapters and what's unverified, the guardrails, the limits and the sources.",
}

const ADAPTERS: { name: string; what: string; env: string; state: "works" | "unverified" }[] = [
  { name: "Sample inbox", what: "33 .eml files parsed and triaged in the browser with the same code the server runs", env: "none", state: "works" },
  { name: "Rules and templates", what: "Emergency rules, filing, routing, reply timers and template drafts, no AI", env: "none", state: "works" },
  { name: "Claude", what: "Files and drafts with a strict tool schema after the emergency rules run; can add an emergency, never clear one", env: "ANTHROPIC_API_KEY, LETTERTRAY_MODEL", state: "unverified" },
  { name: "IMAP", what: "Reads the newest messages from any IMAP inbox (ImapFlow), read-only", env: "LETTERTRAY_IMAP_HOST, _PORT, _USER, _PASS", state: "unverified" },
  { name: "Gmail", what: "Reads the inbox (gmail.readonly) and saves approved replies as drafts (gmail.compose); never calls send", env: "GMAIL_CLIENT_ID, _SECRET, _REFRESH_TOKEN", state: "unverified" },
  { name: "Outlook (Microsoft 365)", what: "Reads the inbox and saves approved replies with createReply (Mail.ReadWrite, which can't send)", env: "MS_CLIENT_ID, _SECRET, _TENANT_ID, _REFRESH_TOKEN", state: "unverified" },
  { name: "On-call alert", what: "Posts a short message to a Slack or Teams webhook when a danger email arrives from a live inbox", env: "LETTERTRAY_ALERT_WEBHOOK_URL", state: "unverified" },
]

const measured = new Date(run.measured).toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })

export default function HowPage() {
  return (
    <div className="wrap grid gap-10 py-8" style={{ maxWidth: "60rem" }}>
      <div className="grid gap-2">
        <h1 className="m-0 h2">How it works</h1>
        <p className="m-0 muted">What Lettertray does with each email, how the numbers on this site were measured, what&apos;s connected and what isn&apos;t yet, and where the facts come from.</p>
      </div>

      <section aria-labelledby="pipeline" className="grid gap-3">
        <h2 id="pipeline" className="m-0 h4">
          The pipeline
        </h2>
        <ol className="m-0 grid gap-2 ps-3">
          <li>
            <strong>Parse.</strong> The raw message is read with postal-mime: plain text, HTML-only mail, quoted-printable, attachments and Reply-To. Quoted earlier
            replies are dropped so an old “gas smell” in a thread doesn&apos;t fire again; forwarded text is kept.
          </li>
          <li>
            <strong>Emergency rules.</strong> Plain rules for dangers (gas, burst pipes and flooding, no power or live wires, a home that can&apos;t be secured, fire,
            structural damage, someone stuck in a lift) and for the other emergency repairs on the s 214 list. Negation (“no smell of gas”, “can&apos;t smell gas”),
            figures of speech (“flooded with emails”) and “it&apos;s fixed now” are handled. <Link href="/rules">See and test the rules</Link>.
          </li>
          <li>
            <strong>File.</strong> With the AI off, weighted keywords pick the category and the page shows which words decided it. With the AI on, Claude picks it
            through a strict tool schema. An emergency repair is always filed as urgent, whatever either says.
          </li>
          <li>
            <strong>Who and where.</strong> The sender&apos;s address is looked up in the tenancy register (tenants, then owners). If it isn&apos;t there, the property is
            found from the text (an address, “unit 3”, a suburb only if one property matches). The issue is pulled out in one line.
          </li>
          <li>
            <strong>Route and time.</strong> The routing table sends it to a person. The reply timer counts Brisbane business hours (fixed UTC+10, Queensland
            holidays skipped); an emergency runs on the clock, day or night.
          </li>
          <li>
            <strong>Draft.</strong> The agency&apos;s templates (or Claude) write a reply that quotes the policy. Every quote is checked against the{" "}
            <Link href="/policy">policy text</Link>. The draft and any edits are checked for money offers, admissions of fault, legal claims, promises of a time,
            leftover placeholders and other people&apos;s contact details. Nothing is blocked; a person reads the flags and decides.
          </li>
          <li>
            <strong>A person sends it.</strong> On a real mailbox the approved reply is saved as a draft in Gmail or Outlook and sent from there. The demo marks it as
            sent and stops.
          </li>
        </ol>
      </section>

      <section aria-labelledby="measured" className="grid gap-3">
        <h2 id="measured" className="m-0 h4">
          How the numbers were measured
        </h2>
        <p className="m-0">
          On {measured}, <code>scripts/sample-run.ts</code> parsed the {run.emails} sample emails from their .eml files, ran the rules pipeline on each (no AI), and
          compared the result with our own label for each email. <strong>We wrote the emails, the labels and the rules</strong>, and some emails were written to trip the
          rules up, so this shows the rules handle the cases we designed. It says nothing about accuracy on a real agency&apos;s inbox; that needs a sample of its own
          mail.
        </p>
        <div className="scroll-x rounded-lg border bg-white" tabIndex={0} role="region" aria-label="Sample results">
          <table className="table m-0 align-middle">
            <tbody>
              <tr>
                <th scope="row">Dangerous emails escalated</th>
                <td>
                  {run.danger.caught} of {run.danger.labelled}, with {run.danger.falseAlarms} false alarms
                </td>
              </tr>
              <tr>
                <th scope="row">Other emergency repairs sent to the urgent queue</th>
                <td>{run.emergencyRepairsNotDanger}</td>
              </tr>
              <tr>
                <th scope="row">Filed the way we labelled them</th>
                <td>
                  {run.category.matched} of {run.category.of}
                </td>
              </tr>
              <tr>
                <th scope="row">Property found (emails about one property)</th>
                <td>
                  {run.propertyFound.matched} of {run.propertyFound.of}, {run.propertyFound.byText} of them from the text because the sender wasn&apos;t on file
                </td>
              </tr>
              <tr>
                <th scope="row">Drafts written</th>
                <td>
                  {run.drafts.written} (spam gets none); {run.drafts.citationsVerified} of {run.drafts.citations} policy quotes found word for word; {run.drafts.flagged} drafts
                  flagged
                </td>
              </tr>
              <tr>
                <th scope="row">Time to triage one email</th>
                <td>
                  median {run.triageMs.median} ms, slowest {run.triageMs.max} ms ({run.triageMs.where})
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <h3 className="h6 mb-0 mt-2">The two it gets wrong</h3>
        <ul className="m-0 ps-3">
          {run.category.misses.map((m) => (
            <li key={m.id}>
              “{m.subject}”: filed as {CATEGORY_LABEL[m.rules as Category].toLowerCase()}, we&apos;d file it as {CATEGORY_LABEL[m.label as Category].toLowerCase()}.{" "}
              {m.id === "18-gas-bill"
                ? "The tenant asks for the gas hot water system to be checked because the bill has doubled. Only one weak repair word scores, under the threshold, so the rules call it other mail. A person, or Claude, sees a repair request. (Their \"can't smell gas\" is correctly not escalated.)"
                : "An owner forwards the water utility's notice of a scheduled meter replacement. \"Replacement\" in the subject counts as a repair word, so the rules call it a routine repair; it's only information."}
            </li>
          ))}
        </ul>
        <p className="m-0 text-sm muted">We left these as they are rather than tune the rules to the test set.</p>
        <h3 className="h6 mb-0 mt-2">Mentioned, correctly not escalated</h3>
        <ul className="m-0 ps-3">
          {run.mentionedNotEscalated.map((m) => (
            <li key={m.id}>
              “{m.subject}”: {m.what.join("; ")}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="adapters" className="grid gap-3">
        <h2 id="adapters" className="m-0 h4">
          Adapters
        </h2>
        <p className="m-0">
          “Unverified” means built against the official documentation and covered by unit tests with stand-ins, but not yet run against a real account. Each is off
          unless its environment variables are set, and the live inbox routes also need an admin token.
        </p>
        <div className="scroll-x rounded-lg border bg-white" tabIndex={0} role="region" aria-label="Adapters">
          <table className="table m-0 align-middle" style={{ minWidth: "40rem" }}>
            <thead>
              <tr>
                <th scope="col">Adapter</th>
                <th scope="col">What it does</th>
                <th scope="col">Turned on by</th>
                <th scope="col">State</th>
              </tr>
            </thead>
            <tbody>
              {ADAPTERS.map((a) => (
                <tr key={a.name}>
                  <th scope="row">{a.name}</th>
                  <td className="text-sm">{a.what}</td>
                  <td className="text-sm mono">{a.env}</td>
                  <td>{a.state === "works" ? <span className="chip chip-ok">Works in the demo</span> : <span className="chip chip-soon">Unverified</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="guardrails" className="grid gap-3">
        <h2 id="guardrails" className="m-0 h4">
          Guardrails
        </h2>
        <ul className="m-0 grid gap-1 ps-3">
          <li>No email is ever sent by Lettertray. Approved replies become drafts in the mailbox; the demo sends nothing at all.</li>
          <li>The emergency rules run before the AI. Claude can raise a possible emergency the rules missed; it can&apos;t clear one the rules found.</li>
          <li>Claude answers through a strict tool schema, at low effort, with the model set by an environment variable. If it fails or refuses, the rules result stays and the page says so.</li>
          <li>Citations are checked against the policy, word for word (ignoring case and punctuation). A quote that isn&apos;t there is shown as not found.</li>
          <li>Every public endpoint is rate-limited per IP (triage 120 an hour, Claude 20 a day; live inbox routes 30 an hour and admin-only).</li>
          <li>Pasted emails are triaged in memory and not stored or logged.</li>
          <li>Business details, tenants and phone numbers are fictional (phone numbers from the ranges ACMA reserves for fiction).</li>
        </ul>
      </section>

      <section aria-labelledby="limits" className="grid gap-3">
        <h2 id="limits" className="m-0 h4">
          Limits
        </h2>
        <ul className="m-0 grid gap-1 ps-3">
          <li>The rules are English-only and tuned on emails we wrote. Expect misses on a real inbox until they&apos;re tuned on its mail.</li>
          <li>Whether a repair is “serious” enough to be an emergency is a judgment call. The rules err towards a person looking at it.</li>
          <li>Holidays are loaded for 2027 only, for the Brisbane area. Another year or region needs its list added.</li>
          <li>Attachments (photos of the damage, PDFs) are listed but not read.</li>
          <li>The tenancy register is a file in the code; a real agency would sync it from its property management system.</li>
          <li>The demo keeps your replies in this browser only (localStorage). Reset clears them.</li>
          <li>The rate limits are kept in memory per server instance, so they&apos;re approximate.</li>
        </ul>
      </section>

      <section aria-labelledby="sources-h" id="sources" className="grid gap-3">
        <h2 id="sources-h" className="m-0 h4">
          Sources
        </h2>
        <p className="m-0 text-sm muted">
          Read on {CHECKED}. “Archived copy” means we read a web.archive.org capture because the site refuses automated requests.
        </p>
        <ul className="m-0 grid gap-2 ps-3 text-sm">
          {SOURCES.map((s) => (
            <li key={s.url + s.what}>
              <a href={s.url} rel="noopener">
                {s.what}
              </a>
              {s.read === "copy" ? " (archived copy)" : s.read === "search" ? " (search results only)" : ""}
              {s.note ? `. ${s.note}` : ""}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
