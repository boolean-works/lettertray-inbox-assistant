import { z } from "zod"
import { LIMITS, clientIp, isAdmin, json, overLimit } from "@/lib/guard"
import { saveDraft, sourceEnabled } from "@/lib/sources"

const Body = z.object({
  source: z.enum(["gmail", "outlook"]),
  messageId: z.string().min(1).max(500),
  threadId: z.string().max(500).optional(),
  to: z.string().email(),
  subject: z.string().max(500),
  body: z.string().min(1).max(10_000),
  approvedBy: z.string().min(2).max(100),
})

/** Save a reply a person has approved as a draft in Gmail or Outlook. It is never sent from here. */
export async function POST(req: Request) {
  if (overLimit(`admin:${clientIp(req)}`, ...LIMITS.admin)) return json({ error: "Too many requests." }, 429)
  if (!isAdmin(req)) return json({ error: "This needs the admin token." }, 401)
  const parsed = Body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return json({ error: "Missing or invalid fields.", fields: parsed.error.issues.map((i) => i.path.join(".")) }, 400)
  if (!sourceEnabled(parsed.data.source)) return json({ error: `${parsed.data.source} isn't configured on this deployment.` }, 503)
  try {
    const { id } = await saveDraft(parsed.data)
    return json({ saved: true, draftId: id, sent: false })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Saving the draft failed." }, 502)
  }
}
