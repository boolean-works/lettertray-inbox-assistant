import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { beforeEach, describe, it } from "node:test"
import { parseEmail } from "../engine/parse"
import { triageRules } from "../engine/pipeline"
import { POST as triagePOST } from "../app/api/triage/route"
import { POST as sourcesPOST } from "../app/api/sources/[source]/route"
import { POST as draftsPOST } from "../app/api/drafts/route"
import { switches } from "./switches"
import { TOOL, callClaude, claudeTriage, type MessagesClient } from "./claude"
import { resetLimits } from "./guard"
import { GMAIL, GOOGLE_TOKEN, GRAPH, fetchGmail, fetchImap, fetchOutlook, saveDraft, sendAlert, type ImapLike } from "./sources"

const dir = join(import.meta.dirname, "..", "..", "public", "samples", "inbox")
const load = async (id: string) => parseEmail(readFileSync(join(dir, `${id}.eml`)), id)

function fake(replies: unknown[]) {
  const calls: Record<string, unknown>[] = []
  const client: MessagesClient = {
    beta: {
      messages: {
        async create(params) {
          calls.push(params)
          const r = replies.shift()
          if (r instanceof Error) throw r
          return r as never
        },
      },
    },
  }
  return { client, calls }
}
const toolUse = (input: Record<string, unknown>) => ({ model: "claude-opus-5-5", stop_reason: "tool_use", content: [{ type: "tool_use", name: "triage_email", input }] })
const base = { emergency_suspected: false, emergency_reason: null, tenant_name: null, property_hint: null, note_for_staff: null }

describe("Claude adapter (fake client)", () => {
  it("uses a strict tool, no forced tool_choice, low effort and the server-side fallback", async () => {
    const e = await load("07-rent-late")
    const { client, calls } = fake([toolUse({ ...base, category: "rent", issue: "Rent two days late", reply: "Hi Sophie,\n\nThanks for letting us know early (policy 4.2).", citations: [{ section: "4.2", quote: "tell us as early as you can and let us know when you'll pay" }] })])
    const t = await claudeTriage(e, triageRules(e), { client })
    assert.equal(TOOL.strict, true)
    assert.equal(calls[0].tool_choice, undefined)
    assert.deepEqual(calls[0].output_config, { effort: "low" })
    assert.deepEqual(calls[0].betas, ["server-side-fallback-2026-07-01"])
    assert.equal(t.categorySource, "claude")
    assert.equal(t.draft?.source, "claude")
    assert.ok(t.draft?.citations[0].verified)
    assert.match(t.draft!.body, /\n\nJosh\nBrushbox Property Management/)
  })
  it("marks a citation unverified when the quote isn't in the section", async () => {
    const e = await load("07-rent-late")
    const { client } = fake([toolUse({ ...base, category: "rent", issue: "x", reply: "Hi Sophie, no late fee will apply (policy 4.2).", citations: [{ section: "4.2", quote: "no late fee will ever apply to you" }] })])
    const t = await claudeTriage(e, triageRules(e), { client })
    assert.equal(t.draft?.citations[0].verified, false)
  })
  it("can't clear an emergency the rules found", async () => {
    const e = await load("31-gas-smell")
    const { client } = fake([toolUse({ ...base, category: "general", issue: "Smells something", reply: "Hi Fatima, thanks.", citations: [] })])
    const t = await claudeTriage(e, triageRules(e), { client })
    assert.equal(t.emergency.escalate, true)
    assert.equal(t.category, "maintenance_urgent")
    assert.equal(t.route.assignee, "tom")
  })
  it("can raise an emergency the rules missed, and says so", async () => {
    const e = await load("20-small-repairs")
    const { client } = fake([toolUse({ ...base, category: "maintenance_routine", emergency_suspected: true, emergency_reason: "Says the door handle came off and they're locked out", issue: "x", reply: "Hi Liam, thanks.", citations: [] })])
    const t = await claudeTriage(e, triageRules(e), { client })
    assert.equal(t.emergency.escalate, true)
    assert.match(t.reasons[0], /Claude flagged a possible emergency/)
    assert.equal(t.sla.minutes, 15)
  })
  it("flags money and privacy problems in Claude's draft", async () => {
    const e = await load("23-dishwasher-waiting")
    const { client } = fake([toolUse({ ...base, category: "complaint", issue: "x", reply: "Hi Jack, we'll give you a rent reduction. Call Ella Marsh on 0491 570 006.", citations: [] })])
    const t = await claudeTriage(e, triageRules(e), { client })
    assert.deepEqual(t.draft?.flags.map((f) => f.kind).sort(), ["money", "privacy", "privacy"])
  })
  it("re-prompts once when no tool call comes back, then gives up", async () => {
    const e = await load("07-rent-late")
    const text = { model: "m", stop_reason: "end_turn", content: [{ type: "text" }] }
    const ok = fake([text, toolUse({ ...base, category: "rent", issue: "x", reply: "Hi", citations: [] })])
    await callClaude(e, triageRules(e), { client: ok.client })
    assert.equal(ok.calls.length, 2)
    const bad = fake([text, text])
    await assert.rejects(callClaude(e, triageRules(e), { client: bad.client }), /didn't return/)
  })
  it("stops on a refusal", async () => {
    const e = await load("07-rent-late")
    const { client } = fake([{ model: "m", stop_reason: "refusal", content: [] }])
    await assert.rejects(callClaude(e, triageRules(e), { client }), /declined/)
  })
  it("returns no draft for spam", async () => {
    const e = await load("02-seo-offer")
    const { client } = fake([toolUse({ ...base, category: "spam", issue: "SEO pitch", reply: "", citations: [] })])
    const t = await claudeTriage(e, triageRules(e), { client })
    assert.equal(t.draft, null)
  })
})

function fakeFetch(routes: Record<string, (init?: RequestInit) => Response>) {
  const seen: { url: string; init?: RequestInit }[] = []
  const f = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input)
    seen.push({ url, init })
    const key = Object.keys(routes).find((k) => url.startsWith(k))
    if (!key) return new Response("not found", { status: 404 })
    return routes[key](init)
  }) as typeof fetch
  return { f, seen }
}

describe("mail sources (fakes; unverified against real mailboxes)", () => {
  beforeEach(() => {
    Object.assign(process.env, { GMAIL_CLIENT_ID: "id", GMAIL_CLIENT_SECRET: "secret", GMAIL_REFRESH_TOKEN: "rt", MS_CLIENT_ID: "id", MS_CLIENT_SECRET: "s", MS_REFRESH_TOKEN: "rt", MS_TENANT_ID: "contoso" })
  })
  const raw = readFileSync(join(dir, "04-no-hot-water.eml"), "utf8")
  const b64url = Buffer.from(raw).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")

  it("Gmail: refreshes the token, lists the inbox and decodes raw messages", async () => {
    const { f, seen } = fakeFetch({
      [GOOGLE_TOKEN]: () => Response.json({ access_token: "at" }),
      [`${GMAIL}/messages?`]: () => Response.json({ messages: [{ id: "m1" }] }),
      [`${GMAIL}/messages/m1?format=raw`]: () => Response.json({ raw: b64url }),
    })
    const out = await fetchGmail(5, f)
    assert.equal(out[0].raw, raw)
    assert.match(String(seen[0].init?.body), /grant_type=refresh_token/)
    assert.equal((seen[1].init?.headers as Record<string, string>).authorization, "Bearer at")
    assert.match(seen[1].url, /maxResults=5/)
  })
  it("Outlook: Graph inbox list and MIME $value", async () => {
    const { f, seen } = fakeFetch({
      "https://login.microsoftonline.com/contoso/oauth2/v2.0/token": () => Response.json({ access_token: "at" }),
      [`${GRAPH}/mailFolders/inbox/messages?`]: () => Response.json({ value: [{ id: "A1" }] }),
      [`${GRAPH}/messages/A1/$value`]: () => new Response(raw),
    })
    const out = await fetchOutlook(3, f)
    assert.equal(out[0].id, "outlook-A1")
    assert.match(String(seen[0].init?.body), /scope=offline_access\+Mail\.Read/)
  })
  it("IMAP: locks INBOX, fetches the newest sources, releases the lock", async () => {
    let released = false
    const make = (): ImapLike => ({
      async connect() {},
      async getMailboxLock() {
        return { release: () => (released = true) }
      },
      mailbox: { exists: 40 },
      async *fetch(range) {
        assert.equal(range, "31:*")
        yield { uid: 7, source: Buffer.from(raw) }
      },
      async logout() {},
    })
    const out = await fetchImap(10, make)
    assert.equal(out[0].id, "imap-7")
    assert.equal(released, true)
  })
  it("saves an approved reply as a Gmail draft or an Outlook createReply, never a send", async () => {
    const { f, seen } = fakeFetch({
      [GOOGLE_TOKEN]: () => Response.json({ access_token: "at" }),
      [`${GMAIL}/drafts`]: () => Response.json({ id: "d1" }),
      "https://login.microsoftonline.com/": () => Response.json({ access_token: "at" }),
      [`${GRAPH}/messages/A1/createReply`]: () => Response.json({ id: "d2" }),
    })
    assert.deepEqual(await saveDraft({ source: "gmail", messageId: "m1", to: "a@example.com", subject: "Hi", body: "Hello" }, f), { id: "d1" })
    assert.deepEqual(await saveDraft({ source: "outlook", messageId: "A1", to: "a@example.com", subject: "Hi", body: "Hello" }, f), { id: "d2" })
    assert.ok(seen.every((s) => !/\/send\b|messages\/send|sendMail/.test(s.url)))
    assert.match(String(seen.find((s) => s.url.includes("login.microsoftonline"))?.init?.body), /Mail\.ReadWrite/)
  })
  it("alerts only when a webhook is set", async () => {
    delete process.env.LETTERTRAY_ALERT_WEBHOOK_URL
    assert.equal(await sendAlert("x"), false)
    process.env.LETTERTRAY_ALERT_WEBHOOK_URL = "https://hooks.example.com/x"
    const { f, seen } = fakeFetch({ "https://hooks.example.com/x": () => new Response("ok") })
    assert.equal(await sendAlert("Emergency", f), true)
    assert.equal(JSON.parse(String(seen[0].init?.body)).text, "Emergency")
    delete process.env.LETTERTRAY_ALERT_WEBHOOK_URL
  })
})

const post = (url: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(url, { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers: { "x-forwarded-for": "203.0.113.9", ...headers } })

describe("API routes", () => {
  beforeEach(() => {
    resetLimits()
    delete process.env.ANTHROPIC_API_KEY
    delete process.env.LETTERTRAY_ADMIN_TOKEN
  })
  it("triages a raw email and a pasted one; AI off says so", async () => {
    const raw = readFileSync(join(dir, "31-gas-smell.eml"), "utf8")
    const a = await (await triagePOST(post("http://x/api/triage", { raw, ai: true }))).json()
    assert.equal(a.triage.emergency.escalate, true)
    assert.equal(a.ai, "off")
    const b = await (await triagePOST(post("http://x/api/triage", { from: "x@example.com", subject: "rent", body: "I'll pay the rent on Friday, sorry it's late" }))).json()
    assert.equal(b.triage.category, "rent")
  })
  it("rejects bad input, big input and floods", async () => {
    assert.equal((await triagePOST(post("http://x/api/triage", "not json"))).status, 400)
    assert.equal((await triagePOST(post("http://x/api/triage", {}))).status, 400)
    assert.equal((await triagePOST(post("http://x/api/triage", { body: "x".repeat(210_000) }))).status, 413)
    let last = 200
    for (let i = 0; i < 121; i++) last = (await triagePOST(post("http://x/api/triage", { body: "hello there" }))).status
    assert.equal(last, 429)
  })
  it("real mailboxes and drafts need the admin token", async () => {
    const ctx = { params: Promise.resolve({ source: "gmail" }) }
    assert.equal((await sourcesPOST(post("http://x/api/sources/gmail", {}), ctx as never)).status, 401)
    assert.equal((await sourcesPOST(post("http://x/api/sources/nope", {}), { params: Promise.resolve({ source: "nope" }) } as never)).status, 404)
    process.env.LETTERTRAY_ADMIN_TOKEN = "a-long-admin-token-123"
    delete process.env.LETTERTRAY_IMAP_HOST
    const imap = { params: Promise.resolve({ source: "imap" }) }
    assert.equal((await sourcesPOST(post("http://x/api/sources/imap", {}, { authorization: "Bearer a-long-admin-token-123" }), imap as never)).status, 503)
    assert.equal((await draftsPOST(post("http://x/api/drafts", { source: "gmail" }))).status, 401)
    assert.equal((await draftsPOST(post("http://x/api/drafts", { source: "gmail" }, { authorization: "Bearer a-long-admin-token-123" }))).status, 400)
  })
  it("status shows switches, never secrets", async () => {
    process.env.ANTHROPIC_API_KEY = "sk-test-secret"
    const s = switches()
    assert.equal(s.claude, true)
    assert.doesNotMatch(JSON.stringify(s), /sk-test-secret/)
  })
})
