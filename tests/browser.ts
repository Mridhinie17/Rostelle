import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1360, height: 880 } });
  p.setDefaultTimeout(10000);
  const errors: string[] = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on("response", async (r) => {
    if (r.status() >= 400)
      console.log(r.status(), await r.text().catch(() => ""));
  });
  await p.goto(process.env.APP_URL || "http://localhost:3000");
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const shot = async (name: string) => {
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: "docs/" + name + ".png" });
  };
  await p.waitForTimeout(900);
  await shot("login");
  await p.getByLabel("Username").fill("manager");
  await p.getByLabel("Password", { exact: true }).fill("RostelleDemo!");
  await click("Sign in");
  await click("Settings");
  p.once("dialog", (d) => d.accept("RESET"));
  await click("Reset demo data");
  await p.getByText(/Saved · reset/).waitFor();
  await click("Overview");
  await click("Generate roster");
  await click("Use plan");
  await p.locator("table").first().waitFor();
  await shot("roster");
  for (const x of ["Pod", "Brand", "Process", "Employee", "Daily", "Company"]) {
    await click(x);
    assert((await p.locator("tbody tr").count()) > 0);
  }
  await click("Overview");
  await p.waitForTimeout(5200);
  await shot("overview");
  await click("Resolve");
  await click("Preview assignment");
  await click("Confirm & apply");
  await p.getByText(/Saved · resolve/).waitFor();
  await p.reload();
  await p.getByText("100%", { exact: true }).first().waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);
  await shot("mobile");
  assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  console.log("Browser passes");
} finally {
  await browser.close();
}
