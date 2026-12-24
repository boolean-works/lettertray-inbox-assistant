import { expect, test } from "@playwright/test"
import run from "../src/content/sample-run.json" with { type: "json" }

test("home shows only measured numbers, with the method linked", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1 })).toContainText("info@ sorted")
  await expect(page.getByText(`${run.danger.caught} of ${run.danger.labelled}`, { exact: true })).toBeVisible()
  await expect(page.getByText(`${run.category.matched} of ${run.category.of}`, { exact: true })).toBeVisible()
  await expect(page.getByText("We wrote the emails")).toBeVisible()
  await page.getByRole("link", { name: "How it was measured" }).click()
  await expect(page).toHaveURL(/how-it-works#measured/)
  await expect(page.getByText("Gas bill doubled", { exact: false }).first()).toBeVisible()
  await expect(page.getByRole("cell", { name: "Unverified" }).first()).toBeVisible()
})

test("the rules tester handles negation, figures of speech and real dangers", async ({ page }) => {
  await page.goto("/rules")
  const box = page.getByLabel("Email text")
  const verdict = page.getByTestId("verdict")
  await expect(verdict).toHaveText("Danger: escalates at once")
  await box.fill("There's no smell of gas since the plumber came")
  await expect(verdict).toHaveText("No emergency")
  await box.fill("Sorry to flood your inbox with questions about the lease")
  await expect(verdict).toHaveText("No emergency")
  await box.fill("The toilet is blocked and it's our only one")
  await expect(verdict).toHaveText("Emergency repair: urgent queue")
  await box.fill("Water is pouring through the bathroom ceiling")
  await expect(verdict).toHaveText("Danger: escalates at once")
})

test("try an email: written, phishing and raw source", async ({ page, request }) => {
  await page.goto("/try")
  await page.getByRole("button", { name: "Hot water's gone" }).click()
  await page.getByRole("button", { name: "Triage this email" }).click()
  await expect(page.getByText("Emergency repair", { exact: true })).toBeVisible()
  await expect(page.getByText("Ella Marsh, tenant")).toBeVisible()
  await expect(page.getByText("Townhouse 7, Paddington", { exact: false }).first()).toBeVisible()
  await page.getByRole("button", { name: "Phishing" }).click()
  await page.getByRole("button", { name: "Triage this email" }).click()
  await expect(page.getByText("This looks like spam or phishing")).toBeVisible()
  const raw = await (await request.get("/samples/inbox/22-break-lease.eml")).text()
  await page.getByRole("button", { name: "Paste the raw source" }).click()
  await page.getByLabel(/Raw email/).fill(raw)
  await page.getByRole("button", { name: "Triage this email" }).click()
  await expect(page.getByRole("heading", { name: "Breaking our lease early" })).toBeVisible()
  await expect(page.getByText(/Leila Haddad/).first()).toBeVisible()
})

test("policy sections have stable anchors and the sample notice", async ({ page }) => {
  await page.goto("/policy#s-5-3")
  await expect(page.locator("#s-5-3")).toBeVisible()
  await expect(page.getByText("Sample content for a fictional agency, not legal advice.")).toBeVisible()
})
