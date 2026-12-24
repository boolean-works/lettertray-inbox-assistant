import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, it } from "node:test"
import labels from "../content/sample-labels.json"
import { POLICY } from "../content/policy"
import { quoteFrom, verifyCitation } from "./citations"
import { checkDraft } from "./draft-check"
import { emailFromParts, ownWords, parseEmail } from "./parse"
import { triageRules } from "./pipeline"
import { addBusinessMinutes, atLocal, businessMinutesBetween, isBusinessTime, local, nextOpen } from "./time"

const dir = join(import.meta.dirname, "..", "..", "public", "samples", "inbox")
const L = labels as Record<string, { category: string; danger: boolean; property: string | null; tenant: string | null }>
const load = async (id: string) => parseEmail(readFileSync(join(dir, `${id}.eml`)), id)
const iso = (s: string) => new Date(s).getTime()

describe("business time (Brisbane, UTC+10, no daylight saving)", () => {
  it("converts to local time", () => {
    assert.deepEqual(local(iso("2027-02-08T23:40:00Z")), { date: "2027-02-09", weekday: 2, minutes: 9 * 60 + 40 })
  })
  it("knows open hours, weekends and holidays", () => {
    assert.equal(isBusinessTime(atLocal("2027-02-09", 9 * 60)), true)
    assert.equal(isBusinessTime(atLocal("2027-02-09", 8 * 60 + 29)), false)
    assert.equal(isBusinessTime(atLocal("2027-02-09", 17 * 60)), false)
    assert.equal(isBusinessTime(atLocal("2027-02-13", 10 * 60)), false) // Saturday
    assert.equal(isBusinessTime(atLocal("2027-08-11", 10 * 60)), false) // Royal Queensland Show, Brisbane
    assert.equal(isBusinessTime(atLocal("2027-04-26", 10 * 60)), false) // Anzac Day observed
  })
  it("starts the clock at the next opening", () => {
    assert.equal(nextOpen(atLocal("2027-02-08", 21 * 60)), atLocal("2027-02-09", 8 * 60 + 30))
    assert.equal(nextOpen(atLocal("2027-03-25", 18 * 60)), atLocal("2027-03-30", 8 * 60 + 30)) // Easter
  })
  it("adds business minutes across nights and weekends", () => {
    assert.equal(addBusinessMinutes(atLocal("2027-02-08", 22 * 60), 120), atLocal("2027-02-09", 10 * 60 + 30))
    assert.equal(addBusinessMinutes(atLocal("2027-02-12", 16 * 60), 120), atLocal("2027-02-15", 9 * 60 + 30)) // Fri 4pm + 2h → Mon 9:30
    assert.equal(addBusinessMinutes(atLocal("2027-02-09", 9 * 60), 510), atLocal("2027-02-10", 9 * 60))
  })
  it("counts business minutes between two times", () => {
    assert.equal(businessMinutesBetween(atLocal("2027-02-12", 16 * 60), atLocal("2027-02-15", 9 * 60 + 30)), 120)
    assert.equal(businessMinutesBetween(atLocal("2027-02-15", 9 * 60 + 30), atLocal("2027-02-12", 16 * 60)), -120)
  })
})

describe("parsing", () => {
  it("reads headers, quoted-printable text, HTML-only mail and attachments", async () => {
    const roof = await load("19-roof-leak")
    assert.equal(roof.from.address, "mei.lin.zhou@example.com")
    assert.equal(roof.date, "2027-02-08T14:40:00.000Z")
    assert.deepEqual(roof.attachments.map((a) => a.filename), ["ceiling-leak.png"])
    const seo = await load("02-seo-offer")
    assert.match(seo.text, /first page of Google for "property management Brisbane"/)
    assert.equal(seo.subject, "Get Brushbox to #1 on Google 🚀")
    const phish = await load("05-mailbox-full")
    assert.equal(phish.replyTo, "verify@example.net")
  })
  it("drops quoted replies", async () => {
    const paid = await load("32-rent-paid")
    assert.doesNotMatch(ownWords(paid.text), /two days late/)
  })
})

describe("the sample inbox through the rules", () => {
  it("escalates exactly the three emails we labelled as dangerous, and no others", async () => {
    for (const id of Object.keys(L)) {
      const t = triageRules(await load(id))
      assert.equal(t.emergency.escalate, L[id].danger, `${id}: ${t.emergency.hits.map((h) => h.rule).join(",")}`)
    }
  })
  it("matches our labels on 31 of 33, and the two misses are the ones the README names", async () => {
    const misses: string[] = []
    for (const id of Object.keys(L)) {
      const t = triageRules(await load(id))
      if (t.category !== L[id].category) misses.push(id)
    }
    assert.deepEqual(misses, ["18-gas-bill", "24-meter-letter"])
  })
  it("finds the property for every email that has one, by sender or by text", async () => {
    for (const id of Object.keys(L)) {
      const t = triageRules(await load(id))
      assert.equal(t.extracted.property?.id ?? null, L[id].property, id)
    }
    const oven = triageRules(await load("28-oven-dead"))
    assert.equal(oven.extracted.matchedBy, "text")
    assert.match(oven.route.reason, /isn't on file/)
  })
  it("routes an emergency in business hours to the property manager, after hours to on call", async () => {
    const water = triageRules(await load("29-water-ceiling"))
    assert.equal(water.route.assignee, "tom") // ANN-01 is Tom's
    assert.deepEqual(water.route.cc, ["mia"])
    assert.equal(water.sla.dueAt, "2027-02-08T23:46:00.000Z")
    const door = triageRules(await load("11-back-door"))
    assert.equal(door.route.assignee, "tom") // RED-06 is Priya's, but Tom is on call
    assert.match(door.route.reason, /after hours/)
  })
  it("never drafts a reply to spam, and every template citation is verified", async () => {
    for (const id of Object.keys(L)) {
      const t = triageRules(await load(id))
      if (t.category === "spam") assert.equal(t.draft, null)
      else for (const c of t.draft!.citations) assert.ok(c.verified, `${id} ${c.section}`)
      if (t.draft) assert.deepEqual(t.draft.flags, [], `${id}: ${t.draft.flags.map((f) => f.text)}`)
    }
  })
  it("starts urgent SLAs at the next opening when mail arrives overnight", async () => {
    const hot = triageRules(await load("04-no-hot-water"))
    assert.equal(hot.sla.dueAt, new Date(atLocal("2027-02-09", 10 * 60 + 30)).toISOString())
  })
})

describe("written emails", () => {
  it("files bank-detail phishing from an unknown sender as spam, and the same words from a tenant as rent", () => {
    const body = "Your rental account has been suspended. Click here to verify your bank details within 24 hours or your bond will be forfeited."
    assert.equal(triageRules(emailFromParts({ from: "billing@portal.example.net", subject: "Action required", body })).category, "spam")
    assert.equal(triageRules(emailFromParts({ from: "ella.marsh@example.com", subject: "New bank details", body: "Hi, I've changed banks. What bank details should I use for the rent now?" })).category, "rent")
  })
})

describe("citations and draft checks", () => {
  it("every policy section is citable", () => {
    for (const p of POLICY) for (const s of p.sections) assert.ok(verifyCitation(s.id, s.text.slice(0, 60)).verified, s.id)
  })
  it("rejects a quote that isn't in the section", () => {
    assert.equal(verifyCitation("2.4", "we will pay for any repair you choose").verified, false)
    assert.equal(verifyCitation("9.9", "anything at all here").verified, false)
    assert.equal(verifyCitation("2.4", quoteFrom("2.4", "up to an amount equal to 4 weeks' rent")).verified, true)
  })
  it("flags money, fault, legal advice, other people's details and placeholders", () => {
    const kinds = (s: string) => checkDraft(s, { email: "ella.marsh@example.com" }).map((f) => f.kind)
    assert.deepEqual(kinds("We'll give you a rent reduction for the trouble."), ["money"])
    assert.deepEqual(kinds("Sorry, this was our fault."), ["fault"])
    assert.deepEqual(kinds("Under the Act you are entitled to compensation"), ["money", "legal"])
    assert.deepEqual(kinds("Call Sam Okafor on 0491 570 156"), ["privacy", "privacy"])
    assert.deepEqual(kinds("Hi {tenant_first}, thanks"), ["placeholder"])
    assert.deepEqual(kinds("Call Brannock Plumbing & Gas on (07) 5550 0141 any time."), [])
  })
  it("handles a pasted email without headers", () => {
    const t = triageRules(emailFromParts({ from: "someone@example.com", subject: "help", body: "There is water pouring through the ceiling!", date: "2027-02-09T00:00:00Z" }))
    assert.equal(t.emergency.escalate, true)
    assert.equal(t.extracted.matchedBy, "none")
  })
})
