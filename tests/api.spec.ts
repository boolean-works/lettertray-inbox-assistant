import { expect, test } from "@playwright/test"

test.describe.configure({ mode: "serial" })
test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "API checks run once"))

test("status shows switches only", async ({ request }) => {
  const s = await (await request.get("/api/status")).json()
  expect(Object.keys(s).sort()).toEqual(["admin", "alerts", "claude", "model", "sources"])
  expect(JSON.stringify(s)).not.toMatch(/sk-|secret|token/i)
})

test("triage validates input and never sends", async ({ request }) => {
  expect((await request.post("/api/triage", { data: "not json", headers: { "content-type": "application/json" } })).status()).toBe(400)
  expect((await request.post("/api/triage", { data: {} })).status()).toBe(400)
  expect((await request.post("/api/triage", { data: { body: "x".repeat(210_000) } })).status()).toBe(413)
  const r = await request.post("/api/triage", { data: { from: "someone@example.com", subject: "Gas", body: "Strong smell of gas in the laundry" } })
  expect(r.status()).toBe(200)
  const j = await r.json()
  expect(j.triage.emergency.escalate).toBe(true)
  expect(j.ai).toBe("not-requested")
})

test("live inbox and draft routes need the admin token", async ({ request }) => {
  expect((await request.post("/api/sources/imap", { data: {} })).status()).toBe(401)
  expect((await request.post("/api/sources/gmail", { data: {}, headers: { authorization: "Bearer wrong-token-wrong-token" } })).status()).toBe(401)
  expect((await request.post("/api/sources/nope", { data: {} })).status()).toBe(404)
  expect((await request.post("/api/drafts", { data: {} })).status()).toBe(401)
})

test("robots and sitemap", async ({ request }) => {
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /api/")
  const map = await (await request.get("/sitemap.xml")).text()
  for (const p of ["/inbox", "/try", "/rules", "/policy", "/how-it-works"]) expect(map).toContain(`lettertray-inbox-assistant.vercel.app${p}`)
})
