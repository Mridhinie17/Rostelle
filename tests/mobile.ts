import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const app = process.env.APP_URL || "http://localhost:3000";
try {
  const p = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  p.setDefaultTimeout(16000);
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const tap = (name: string) =>
    p.getByRole("button", { name, exact: true }).first().tap();
  const shot = async (name: string) => {
    await p.waitForTimeout(650);
    await p.screenshot({ path: "docs/" + name + ".png" });
  };
  const fits = async () =>
    assert(
      await p.evaluate(() => document.body.scrollWidth <= innerWidth),
      "Unexpected overflow at " + p.url(),
    );
  await p.goto(app);
  await shot("phone-login");
  await fits();
  await p.getByLabel("Username").fill("manager");
  await p.getByLabel("Password", { exact: true }).fill("RostelleDemo!");
  await tap("Sign in");
  await p.locator(".phoneNav").waitFor();
  if (
    await p
      .getByRole("button", { name: "Generate roster", exact: true })
      .count()
  ) {
    await tap("Generate roster");
    await tap("Use plan");
    await p.locator(".duty").first().waitFor();
    await tap("Overview");
  }
  for (const width of [320, 390, 768]) {
    await p.setViewportSize({ width, height: 844 });
    await fits();
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await tap("Roster");
  await p.locator(".duty").first().waitFor();
  await fits();
  await tap("Next day");
  assert.equal(await p.getByLabel("Roster date").inputValue(), "2026-07-02");
  await shot("agenda");
  await p.locator(".agendaSwitch button").last().tap();
  assert((await p.locator(".agenda .duty").count()) > 0);
  await p.locator(".agendaSwitch button").first().tap();
  await p.locator(".duty").first().tap();
  await p.locator("dialog").waitFor();
  await fits();
  await p.locator("dialog select").first().selectOption("WO");
  await tap("Preview impact");
  await p.getByText("Confirm & apply").waitFor();
  await fits();
  p.once("dialog", (d) => d.accept());
  await tap("Close");
  await tap("Company");
  await p.locator(".gridbox").first().waitFor();
  await fits();
  for (const name of ["People", "Pods", "Brands", "Processes", "Settings"]) {
    await tap("More");
    await p.locator("aside").getByRole("button", { name, exact: true }).tap();
    await p.getByRole("heading", { name, exact: true }).waitFor();
    await fits();
  }
  await tap("Changes");
  await tap("Add absence");
  await fits();
  p.once("dialog", (d) => d.accept());
  await tap("Close");
  await tap("Profile");
  await tap("Sign out");
  await p.getByLabel("Username").fill("employee");
  await p.getByLabel("Password", { exact: true }).fill("RostelleDemo!");
  await tap("Sign in");
  await tap("Changes");
  await tap("Request absence");
  await tap("Preview impact");
  await p.getByText("Confirm & apply").waitFor();
  await fits();
  await tap("Confirm & apply");
  await p.getByText("Pending", { exact: true }).first().waitFor();
  await tap("Profile");
  await tap("Sign out");
  await p.getByLabel("Username").fill("lead1");
  await p.getByLabel("Password", { exact: true }).fill("RostelleDemo!");
  await tap("Sign in");
  await p.locator(".duty").first().waitFor();
  assert.equal(await p.locator(".duty").count(), 8);
  await fits();
  assert.deepEqual(errors, []);
  console.log("Phone and tablet checks passed");
} finally {
  await browser.close();
}
