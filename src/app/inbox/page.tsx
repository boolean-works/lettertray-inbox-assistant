import type { Metadata } from "next"
import { Suspense } from "react"
import { InboxApp } from "@/components/inbox-app"

export const metadata: Metadata = {
  title: "Demo inbox",
  description: "A fictional Brisbane property manager's shared inbox, triaged by Lettertray: emergencies first, every email routed with a reply timer, drafts for a person to send.",
}

export default function InboxPage() {
  return (
    <div className="wrap grid gap-4 py-6">
      <div className="grid gap-1">
        <h1 className="m-0 h2">Brushbox Property Management: info@ inbox</h1>
        <p className="m-0 muted" style={{ maxWidth: "52rem" }}>
          A fictional Brisbane agency on Tuesday 9 February 2027. The demo clock starts at 9:40 am and runs in real time, and three more emails arrive in the next
          15 minutes (or deliver them now). Everything here runs in your browser; replies are marked as sent but nothing leaves the page.
        </p>
      </div>
      <Suspense
        fallback={
          <p className="py-10" role="status">
            Loading the inbox…
          </p>
        }
      >
        <InboxApp />
      </Suspense>
    </div>
  )
}
