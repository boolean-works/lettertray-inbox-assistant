import { parseEmail } from "@/engine/parse"
import { triageRules } from "@/engine/pipeline"
import { LIMITS, clientIp, isAdmin, json, overLimit } from "@/lib/guard"
import { SOURCES, fetchSource, sendAlert, sourceEnabled, type SourceId } from "@/lib/sources"

/**
 * POST /api/sources/imap|gmail|outlook with the admin token: read the latest messages from a real mailbox, triage
 * them with the rules, alert on-call for any emergency, and return the results. Nothing is stored or sent.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/sources/[source]">) {
  const { source } = await ctx.params
  if (!SOURCES.includes(source as SourceId)) return json({ error: "Unknown source." }, 404)
  if (overLimit(`admin:${clientIp(req)}`, ...LIMITS.admin)) return json({ error: "Too many requests." }, 429)
  if (!isAdmin(req)) return json({ error: "This needs the admin token." }, 401)
  if (!sourceEnabled(source as SourceId)) return json({ error: `${source} isn't configured on this deployment.` }, 503)
  const limit = Math.max(1, Math.min(25, Number(new URL(req.url).searchParams.get("limit") ?? 10) || 10))
  try {
    const raws = await fetchSource(source as SourceId, limit)
    const results = []
    for (const m of raws) {
      const email = await parseEmail(m.raw, m.id)
      const triage = triageRules(email)
      if (triage.emergency.escalate) await sendAlert(`Emergency email from ${email.from.address}: ${email.subject} (${triage.emergency.hits.filter((h) => !h.suppressed).map((h) => h.label).join(", ")})`)
      results.push({ email, triage })
    }
    return json({ source, count: results.length, results })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Fetch failed." }, 502)
  }
}
