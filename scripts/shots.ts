/**
 * Screenshots and cover images, from a running site. Take them from the live site so the frames show its address.
 *   BASE_URL=https://lettertray-inbox-assistant.vercel.app pnpm shots
 *   pnpm shots compose     (re-compose covers from existing screenshots)
 */
import { chromium, type Browser, type BrowserContextOptions, type Page } from "@playwright/test"
import { copyFile, mkdir } from "node:fs/promises"
import path from "node:path"
import { pathToFileURL } from "node:url"

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3996"
const HOST = "lettertray-inbox-assistant.vercel.app"
const ROOT = process.cwd()
const OUT = path.join(ROOT, "screenshots")
const UPWORK = path.join(ROOT, "upwork")

async function go(page: Page, url: string) {
  await page.goto(BASE + url, { waitUntil: "domcontentloaded" })
  await page.waitForLoadState("networkidle").catch(() => {})
  await page.addStyleTag({ content: "nextjs-portal{display:none!important} *{caret-color:transparent!important}" })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(500)
}
const shot = async (page: Page, name: string) => {
  await page.mouse.move(0, 0)
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.waitForTimeout(300)
  await page.screenshot({ path: path.join(OUT, `${name}.png`) })
  console.log("  ✓", name)
}
async function scrollTo(page: Page, selector: string, offset = 24) {
  await page.locator(selector).first().evaluate((el, o) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - o), offset)
  await page.waitForTimeout(400)
}
const inboxReady = (page: Page) => page.locator(".inbox-list li").first().waitFor({ state: "attached", timeout: 30_000 })

async function desktop(browser: Browser) {
  console.log("desktop")
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, reducedMotion: "reduce" })
  const page = await ctx.newPage()
  await go(page, "/")
  await shot(page, "desktop-home")
  await go(page, "/inbox?m=29-water-ceiling")
  await inboxReady(page)
  await scrollTo(page, "h1", 88)
  await shot(page, "desktop-inbox")
  // The live gas email: deliver it, catch the alert, then open it.
  await go(page, "/inbox")
  await inboxReady(page)
  await page.getByRole("button", { name: /Deliver the next email/ }).click()
  await page.getByRole("alert").filter({ hasText: "Emergency email just arrived" }).waitFor()
  await page.waitForTimeout(400)
  await scrollTo(page, "h1", 88)
  await shot(page, "desktop-arrival")
  await page.getByRole("button", { name: "Open it" }).click()
  await page.getByRole("heading", { name: /escalated at 9:43/ }).waitFor()
  await scrollTo(page, "h1", 88)
  await shot(page, "desktop-gas")
  await go(page, "/inbox?m=04-no-hot-water")
  await inboxReady(page)
  await scrollTo(page, ".inbox-detail h3:has-text('Draft reply')", 160)
  await shot(page, "desktop-draft")
  await go(page, "/rules")
  await page.getByLabel("Email text").fill("There's no smell of gas since the plumber came, but the hot water has stopped again and the toilet is blocked.")
  await page.waitForTimeout(300)
  await scrollTo(page, "#tester", 24)
  await shot(page, "desktop-rules")
  await go(page, "/try")
  await page.getByRole("button", { name: "Rent trouble" }).click()
  await page.getByRole("button", { name: "Triage this email" }).click()
  await page.getByRole("heading", { name: "Rent this fortnight" }).waitFor()
  await shot(page, "desktop-try")
  await go(page, "/how-it-works")
  await scrollTo(page, "#measured", 24)
  await shot(page, "desktop-how")
  await scrollTo(page, "#adapters", 24)
  await shot(page, "desktop-adapters")
  await ctx.close()
}

const phoneCtx: BrowserContextOptions = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  reducedMotion: "reduce",
  userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
}

async function mobile(browser: Browser) {
  console.log("mobile")
  const ctx = await browser.newContext(phoneCtx)
  const page = await ctx.newPage()
  await go(page, "/")
  await shot(page, "mobile-home")
  await go(page, "/inbox")
  await inboxReady(page)
  await scrollTo(page, ".demo-bar", 70)
  await shot(page, "mobile-inbox")
  await go(page, "/inbox?m=29-water-ceiling")
  await page.getByRole("heading", { name: /Emergency: escalated/ }).waitFor()
  await scrollTo(page, ".inbox-detail .alert-danger", 70)
  await shot(page, "mobile-emergency")
  await scrollTo(page, ".inbox-detail h3:has-text('Draft reply')", 70)
  await shot(page, "mobile-draft")
  await ctx.close()
}

async function compose(browser: Browser) {
  console.log("compose")
  const html = pathToFileURL(path.join(ROOT, "scripts", "cover.html")).href
  const frame = (shot: string, code: string, title: string, sub: string, out: string, url: string) => ({
    mode: "frame",
    out: path.join(UPWORK, out),
    w: 1600,
    h: 1200,
    q: { shot, code, title, sub, url: `${HOST}${url}` },
  })
  const jobs: { mode: string; out: string; w: number; h: number; q?: Record<string, string> }[] = [
    { mode: "cover", out: path.join(OUT, "cover.png"), w: 1600, h: 1200 },
    { mode: "og", out: path.join(ROOT, "public", "og.png"), w: 1200, h: 630 },
    frame(
      "desktop-inbox",
      "02",
      "Emergencies first, caught by plain rules before any AI",
      "Water pouring through a ceiling escalates the moment it lands: the words that triggered it are marked, it goes to the property manager with maintenance copied, and a 15-minute timer starts.",
      "02-emergency.png",
      "/inbox",
    ),
    frame(
      "desktop-gas",
      "03",
      "A gas leak arrives at 9:43 and the right person knows at once",
      "New mail is triaged as it lands. An emergency raises an alert (a Slack or Teams webhook on a real inbox) and jumps the queue; everything else slots in by its reply deadline.",
      "03-arrival.png",
      "/inbox",
    ),
    frame(
      "desktop-draft",
      "04",
      "A reply that quotes the agency's own policy, every quote checked",
      "Templates or Claude write the draft; each citation is matched word for word against the policy, and edits are checked live for money offers, admissions, promises and other tenants' details. A person sends it.",
      "04-draft.png",
      "/inbox",
    ),
    frame(
      "desktop-rules",
      "05",
      "\u201cNo smell of gas\u201d doesn't page anyone",
      "The emergency rules handle negation, figures of speech and \u201cit's fixed now\u201d, and they're published with a live tester, the routing table, reply times in Brisbane business hours and the 2027 Queensland holidays.",
      "05-rules.png",
      "/rules",
    ),
    {
      mode: "phones",
      out: path.join(UPWORK, "06-mobile.png"),
      w: 1600,
      h: 1200,
      q: {
        shots: "mobile-inbox,mobile-emergency,mobile-draft",
        code: "06",
        title: "Works from a phone, for whoever's on call",
        sub: "The inbox with its timers, an emergency with the before-you-close checklist, and the draft with its citations, at 390px with 44px tap targets.",
      },
    },
    frame(
      "desktop-how",
      "07",
      "Measured on the sample inbox, misses included",
      "3 of 3 dangerous emails escalated with no false alarms, 31 of 33 filed as we'd file them, and the two misses explained. We wrote the emails and the labels, and the page says so.",
      "07-measured.png",
      "/how-it-works",
    ),
  ]
  for (const job of jobs) {
    const ctx = await browser.newContext({ viewport: { width: job.w, height: job.h }, deviceScaleFactor: 1 })
    const page = await ctx.newPage()
    await page.goto(`${html}?${new URLSearchParams({ mode: job.mode, ...(job.q ?? {}) })}`)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForFunction(() => [...document.images].every((i) => i.complete))
    await page.waitForTimeout(500)
    await page.screenshot({ path: job.out })
    await ctx.close()
    console.log("  ✓", path.relative(ROOT, job.out))
  }
  await copyFile(path.join(OUT, "cover.png"), path.join(UPWORK, "01-cover.png"))
}

async function main() {
  const only = process.argv[2]
  await mkdir(OUT, { recursive: true })
  await mkdir(UPWORK, { recursive: true })
  const browser = await chromium.launch()
  if (!only || only === "screens") {
    await desktop(browser)
    await mobile(browser)
  }
  if (!only || only === "compose") await compose(browser)
  await browser.close()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
