import { timingSafeEqual } from "node:crypto"

/** In memory, per server instance: enough to stop a public demo being hammered. */
const hits = new Map<string, number[]>()

export function overLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now()
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs)
  list.push(now)
  hits.set(key, list)
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k)
  return list.length > max
}

export function resetLimits() {
  hits.clear()
}

export const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local"

export const HOUR = 3_600_000
export const DAY = 24 * HOUR
export const LIMITS = { triage: [120, HOUR], claude: [20, DAY], admin: [30, HOUR] } as const

/** Real mailboxes are only reachable with LETTERTRAY_ADMIN_TOKEN as a bearer token. */
export function isAdmin(req: Request): boolean {
  const want = process.env.LETTERTRAY_ADMIN_TOKEN ?? ""
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "")
  if (want.length < 16 || got.length !== want.length) return false
  return timingSafeEqual(Buffer.from(got), Buffer.from(want))
}

export function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return Response.json(data, { status, headers: { "cache-control": "no-store", ...headers } })
}
