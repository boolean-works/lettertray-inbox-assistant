import { emailFromParts, parseEmail } from "@/engine/parse"
import { triageRules } from "@/engine/pipeline"
import { ClaudeError, claudeEnabled, claudeTriage } from "@/lib/claude"
import { LIMITS, clientIp, json, overLimit } from "@/lib/guard"

const MAX_BYTES = 200_000

/**
 * POST { raw } (an RFC 5322 message) or { from, subject, body }, plus { ai: true } to ask Claude as well.
 * The rules always run first. Nothing is stored and nothing is sent.
 */
export async function POST(req: Request) {
  const ip = clientIp(req)
  if (overLimit(`triage:${ip}`, ...LIMITS.triage)) return json({ error: "Too many requests. Try again in an hour." }, 429)
  const text = await req.text()
  if (text.length > MAX_BYTES) return json({ error: "That email is too big (200 KB limit)." }, 413)
  let input: { raw?: unknown; from?: unknown; name?: unknown; subject?: unknown; body?: unknown; ai?: unknown }
  try {
    input = JSON.parse(text)
  } catch {
    return json({ error: "Send JSON." }, 400)
  }
  let email
  try {
    if (typeof input.raw === "string" && input.raw.trim()) email = await parseEmail(input.raw, "pasted")
    else if (typeof input.body === "string" && input.body.trim())
      email = emailFromParts({ from: typeof input.from === "string" ? input.from : "", name: typeof input.name === "string" ? input.name : "", subject: typeof input.subject === "string" ? input.subject : "", body: input.body })
    else return json({ error: "Paste an email (raw source, or a sender, subject and body)." }, 400)
  } catch {
    return json({ error: "That doesn't look like an email we can read." }, 422)
  }
  const rules = triageRules(email)
  if (input.ai !== true) return json({ email, triage: rules, ai: "not-requested" })
  if (!claudeEnabled()) return json({ email, triage: rules, ai: "off" })
  if (overLimit(`claude:${ip}`, ...LIMITS.claude)) return json({ email, triage: rules, ai: "limit" })
  try {
    return json({ email, triage: await claudeTriage(email, rules), ai: "ok" })
  } catch (e) {
    return json({ email, triage: rules, ai: "error", aiError: e instanceof ClaudeError ? e.message : "Claude couldn't be reached, so this is the rules result." })
  }
}
