import type { Metadata } from "next"
import Link from "next/link"
import { POLICY, POLICY_TITLE, POLICY_VERSION } from "@/content/policy"

export const metadata: Metadata = {
  title: "Policy",
  description: "The sample agency's tenant communication and repairs policy: the document every Lettertray draft cites, quote by quote.",
}

export default function PolicyPage() {
  return (
    <div className="wrap grid gap-6 py-8 lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start grid-min">
      <nav aria-label="Policy parts" className="rounded-lg border bg-white p-3 text-sm lg:sticky lg:top-20">
        <p className="eyebrow mb-1">Parts</p>
        <ol className="m-0 grid gap-1 ps-3">
          {POLICY.map((p) => (
            <li key={p.id}>
              <a href={`#part-${p.id}`} className="inline-flex min-h-11 items-center">
                {p.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="grid gap-6" style={{ maxWidth: "48rem" }}>
        <div className="grid gap-2">
          <p className="eyebrow m-0">Brushbox Property Management</p>
          <h1 className="m-0 h2">{POLICY_TITLE}</h1>
          <p className="m-0 muted">{POLICY_VERSION}</p>
          <div className="rounded-lg border p-3 text-sm" style={{ background: "#fdf6dc", borderColor: "#e9c46a" }}>
            Sample content for a fictional agency, not legal advice. Every draft reply quotes this policy, and each quote is checked word for word against it. Statements
            about Queensland law stick to what we checked on official sources (<Link href="/how-it-works#sources">listed here</Link>); the rest is the sample agency&apos;s
            own practice.
          </div>
        </div>
        {POLICY.map((p) => (
          <section key={p.id} id={`part-${p.id}`} aria-labelledby={`h-part-${p.id}`} className="grid gap-3">
            <h2 id={`h-part-${p.id}`} className="m-0 h4">
              {p.id}. {p.title}
            </h2>
            {p.sections.map((s) => (
              <div key={s.id} id={`s-${s.id.replace(".", "-")}`} className="policy-section p-1">
                <h3 className="h6 mb-1">
                  <span className="mono muted">{s.id}</span> {s.title}
                </h3>
                <p className="m-0">{s.text}</p>
              </div>
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}
