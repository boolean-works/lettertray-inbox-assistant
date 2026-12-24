/**
 * Mail sources. Each returns raw RFC 5322 messages, which go through the same parser and triage as the sample inbox.
 * All three are UNVERIFIED: built against the official docs and tested with fakes, never run against a real mailbox
 * (that needs a mailbox and, for Gmail and Outlook, an OAuth app). They only read; nothing here can send mail.
 *
 * - IMAP: ImapFlow, LETTERTRAY_IMAP_HOST / _PORT / _USER / _PASS (an app password).
 * - Gmail: users.messages.list + get?format=raw, scope gmail.readonly. GMAIL_CLIENT_ID / _SECRET / _REFRESH_TOKEN.
 * - Outlook: Microsoft Graph /me/mailFolders/inbox/messages + /$value, delegated Mail.Read. MS_CLIENT_ID / _SECRET /
 *   _TENANT_ID / _REFRESH_TOKEN.
 */

export type SourceId = "imap" | "gmail" | "outlook"
export const SOURCES: SourceId[] = ["imap", "gmail", "outlook"]
export const MAX_FETCH = 25

type Fetch = typeof fetch
const env = (k: string) => process.env[k] ?? ""

export function sourceEnabled(id: SourceId): boolean {
  if (id === "imap") return Boolean(env("LETTERTRAY_IMAP_HOST") && env("LETTERTRAY_IMAP_USER") && env("LETTERTRAY_IMAP_PASS"))
  if (id === "gmail") return Boolean(env("GMAIL_CLIENT_ID") && env("GMAIL_CLIENT_SECRET") && env("GMAIL_REFRESH_TOKEN"))
  return Boolean(env("MS_CLIENT_ID") && env("MS_CLIENT_SECRET") && env("MS_REFRESH_TOKEN"))
}

export interface RawMessage {
  id: string
  raw: string
}

// ---------- IMAP ----------

export interface ImapLike {
  connect(): Promise<void>
  getMailboxLock(path: string): Promise<{ release(): void }>
  mailbox: false | { exists: number }
  fetch(range: string, query: { source: true; uid: true }): AsyncIterable<{ uid: number; source?: Buffer }>
  logout(): Promise<void>
}

export async function fetchImap(limit = 10, make?: (cfg: Record<string, unknown>) => ImapLike): Promise<RawMessage[]> {
  const cfg = {
    host: env("LETTERTRAY_IMAP_HOST"),
    port: Number(env("LETTERTRAY_IMAP_PORT") || 993),
    secure: true,
    auth: { user: env("LETTERTRAY_IMAP_USER"), pass: env("LETTERTRAY_IMAP_PASS") },
    logger: false,
  }
  const client: ImapLike = make ? make(cfg) : new (await import("imapflow")).ImapFlow(cfg as never)
  await client.connect()
  const out: RawMessage[] = []
  const lock = await client.getMailboxLock("INBOX")
  try {
    const exists = client.mailbox ? client.mailbox.exists : 0
    if (exists > 0) {
      const from = Math.max(1, exists - Math.min(limit, MAX_FETCH) + 1)
      for await (const msg of client.fetch(`${from}:*`, { source: true, uid: true })) {
        if (msg.source) out.push({ id: `imap-${msg.uid}`, raw: msg.source.toString("utf8") })
      }
    }
  } finally {
    lock.release()
  }
  await client.logout()
  return out.reverse()
}

// ---------- OAuth refresh ----------

async function refresh(url: string, params: Record<string, string>, f: Fetch): Promise<string> {
  const res = await f(url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(params) })
  if (!res.ok) throw new Error(`Token refresh failed (${res.status})`)
  const json = (await res.json()) as { access_token?: string }
  if (!json.access_token) throw new Error("Token refresh returned no access token")
  return json.access_token
}

export const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token"
export const GMAIL = "https://gmail.googleapis.com/gmail/v1/users/me"
export const msToken = (tenant: string) => `https://login.microsoftonline.com/${encodeURIComponent(tenant || "common")}/oauth2/v2.0/token`
export const GRAPH = "https://graph.microsoft.com/v1.0/me"

function gmailToken(f: Fetch) {
  return refresh(GOOGLE_TOKEN, { grant_type: "refresh_token", client_id: env("GMAIL_CLIENT_ID"), client_secret: env("GMAIL_CLIENT_SECRET"), refresh_token: env("GMAIL_REFRESH_TOKEN") }, f)
}

function msTokenFor(scope: string, f: Fetch) {
  return refresh(msToken(env("MS_TENANT_ID")), { grant_type: "refresh_token", client_id: env("MS_CLIENT_ID"), client_secret: env("MS_CLIENT_SECRET"), refresh_token: env("MS_REFRESH_TOKEN"), scope: `offline_access ${scope}` }, f)
}

function b64urlDecode(s: string): string {
  return Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8")
}

function b64urlEncode(s: string): string {
  return Buffer.from(s, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

// ---------- Gmail ----------

export async function fetchGmail(limit = 10, f: Fetch = fetch): Promise<RawMessage[]> {
  const token = await gmailToken(f)
  const auth = { authorization: `Bearer ${token}` }
  const list = await f(`${GMAIL}/messages?${new URLSearchParams({ q: "in:inbox newer_than:7d", maxResults: String(Math.min(limit, MAX_FETCH)) })}`, { headers: auth })
  if (!list.ok) throw new Error(`Gmail list failed (${list.status})`)
  const { messages = [] } = (await list.json()) as { messages?: { id: string }[] }
  const out: RawMessage[] = []
  for (const m of messages) {
    const res = await f(`${GMAIL}/messages/${encodeURIComponent(m.id)}?format=raw`, { headers: auth })
    if (!res.ok) throw new Error(`Gmail get failed (${res.status})`)
    const { raw } = (await res.json()) as { raw?: string }
    if (raw) out.push({ id: `gmail-${m.id}`, raw: b64urlDecode(raw) })
  }
  return out
}

// ---------- Outlook (Microsoft Graph) ----------

export async function fetchOutlook(limit = 10, f: Fetch = fetch): Promise<RawMessage[]> {
  const token = await msTokenFor("Mail.Read", f)
  const auth = { authorization: `Bearer ${token}` }
  const list = await f(`${GRAPH}/mailFolders/inbox/messages?${new URLSearchParams({ $top: String(Math.min(limit, MAX_FETCH)), $select: "id", $orderby: "receivedDateTime desc" })}`, { headers: auth })
  if (!list.ok) throw new Error(`Graph list failed (${list.status})`)
  const { value = [] } = (await list.json()) as { value?: { id: string }[] }
  const out: RawMessage[] = []
  for (const m of value) {
    const res = await f(`${GRAPH}/messages/${encodeURIComponent(m.id)}/$value`, { headers: auth })
    if (!res.ok) throw new Error(`Graph get failed (${res.status})`)
    out.push({ id: `outlook-${m.id}`, raw: await res.text() })
  }
  return out
}

export function fetchSource(id: SourceId, limit: number): Promise<RawMessage[]> {
  return id === "imap" ? fetchImap(limit) : id === "gmail" ? fetchGmail(limit) : fetchOutlook(limit)
}

// ---------- Save an approved reply as a draft (never sends) ----------

/**
 * After a person approves a reply, it can be saved as a draft in the real mailbox, where they send it from their own
 * mail client. Gmail: drafts.create (scope gmail.compose, which could also send, so the app simply never calls send).
 * Outlook: createReply (Mail.ReadWrite, which can't send at all). UNVERIFIED, like the sources.
 */
export interface DraftRequest {
  source: "gmail" | "outlook"
  /** The provider's message id (without our "gmail-"/"outlook-" prefix). */
  messageId: string
  threadId?: string
  to: string
  subject: string
  body: string
}

export async function saveDraft(req: DraftRequest, f: Fetch = fetch): Promise<{ id: string }> {
  if (req.source === "gmail") {
    const token = await gmailToken(f)
    const mime = [`To: ${req.to}`, `Subject: ${req.subject.startsWith("Re:") ? req.subject : `Re: ${req.subject}`}`, "MIME-Version: 1.0", "Content-Type: text/plain; charset=utf-8", "", req.body].join("\r\n")
    const res = await f(`${GMAIL}/drafts`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ message: { raw: b64urlEncode(mime), ...(req.threadId ? { threadId: req.threadId } : {}) } }),
    })
    if (!res.ok) throw new Error(`Gmail draft failed (${res.status})`)
    return { id: ((await res.json()) as { id: string }).id }
  }
  const token = await msTokenFor("Mail.ReadWrite", f)
  const res = await f(`${GRAPH}/messages/${encodeURIComponent(req.messageId)}/createReply`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ comment: req.body }),
  })
  if (!res.ok) throw new Error(`Graph createReply failed (${res.status})`)
  return { id: ((await res.json()) as { id: string }).id }
}

// ---------- On-call alert ----------

/**
 * When mail fetched from a real source trips a danger rule, post to a webhook (Slack- or Teams-style incoming webhook:
 * LETTERTRAY_ALERT_WEBHOOK_URL). Never called for the demo inbox or pasted emails. UNVERIFIED.
 */
export async function sendAlert(text: string, f: Fetch = fetch): Promise<boolean> {
  const url = env("LETTERTRAY_ALERT_WEBHOOK_URL")
  if (!url) return false
  const res = await f(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) })
  return res.ok
}
