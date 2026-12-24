import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"

const PAGES = ["/", "/inbox", "/inbox?m=29-water-ceiling", "/try", "/rules", "/policy", "/how-it-works", "/no-such-page"]

async function audit(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([])
}

for (const path of PAGES) {
  test(`${path}: no WCAG 2.2 AA violations, no sideways scroll, footer present`, async ({ page }) => {
    const res = await page.goto(path)
    expect(res?.status()).toBe(path === "/no-such-page" ? 404 : 200)
    await expect(page.locator("h1")).toHaveCount(1)
    if (path.startsWith("/inbox")) await expect(page.getByRole("list").first()).toBeVisible()
    if (path.includes("?m=")) await expect(page.getByRole("heading", { name: /Emergency: escalated/ })).toBeVisible()
    await audit(page)
    const width = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(width).toBeLessThanOrEqual(page.viewportSize()!.width)
    await expect(page.getByText("Lettertray is a Boolean Works product")).toBeVisible()
    await expect(page.getByText("Business details shown are sample content.")).toBeVisible()
  })
}

test("the try page result and the send dialog pass axe too", async ({ page }) => {
  await page.goto("/try")
  await page.getByRole("button", { name: "Smell of gas" }).click()
  await page.getByRole("button", { name: "Triage this email" }).click()
  await expect(page.getByRole("heading", { name: /Emergency: escalated/ })).toBeVisible()
  await audit(page)
  await page.getByRole("button", { name: "Send reply…" }).click()
  await expect(page.locator(".modal.show")).toBeVisible()
  await page.waitForTimeout(500) // let the fade-in finish so contrast is measured at full opacity
  await audit(page)
})

test("tap targets are at least 44px on the inbox", async ({ page }) => {
  await page.goto("/inbox")
  await expect(page.getByRole("list").first()).toBeVisible()
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("main button, main a.btn, main input, main textarea, header a")]
      .filter((el) => el.offsetParent !== null)
      .map((el) => ({ el: el.textContent?.trim().slice(0, 30) || el.tagName, h: el.getBoundingClientRect().height }))
      .filter((x) => x.h < 44),
  )
  expect(small).toEqual([])
})
