import type { Metadata } from "next"
import { TryForm } from "@/components/try-form"

export const metadata: Metadata = {
  title: "Try an email",
  description: "Paste any tenant email and see how Lettertray files it, whether it escalates, who gets it, the reply timer and the draft reply.",
}

export default function TryPage() {
  return (
    <div className="wrap grid gap-5 py-8">
      <div className="grid gap-1">
        <h1 className="m-0 h2">Try an email</h1>
        <p className="m-0 muted" style={{ maxWidth: "50rem" }}>
          Write or paste an email as a tenant, owner or stranger would send it to the fictional agency. It&apos;s triaged on our server against the same rules, tenancy
          register and policy as the demo inbox. Nothing is stored or sent. Use made-up details, not a real person&apos;s.
        </p>
      </div>
      <TryForm />
    </div>
  )
}
