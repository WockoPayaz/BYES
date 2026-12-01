import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";

const base = process.env.BYES_URL || "http://127.0.0.1:5174";
const output = "output/playwright/pass-2";
await mkdir(output, { recursive: true });
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const browser = await chromium.launch({
  executablePath:
    process.env.BYES_BROWSER || (existsSync(chrome) ? chrome : undefined),
});
const issues = [];
async function audit(page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  for (const v of violations)
    issues.push(
      v.id + ": " + v.nodes.map((n) => n.target.join(" ")).join(", "),
    );
}
async function inspect(page) {
  await page.evaluate(() => document.fonts.ready);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
    "document overflow",
  );
  assert.equal(await page.locator("h1").count(), 1);
  assert.equal(await page.locator("#direction").count(), 0);
  const badLinks = await page
    .locator('a[href^="/#"]')
    .evaluateAll((links) =>
      links
        .filter((a) => !document.getElementById(a.hash.slice(1)))
        .map((a) => a.href),
    );
  if (new URL(page.url()).pathname === "/") assert.deepEqual(badLinks, []);
}
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on("pageerror", (e) => issues.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") issues.push(m.text());
  });
  page.on("response", (r) => {
    if (r.status() >= 400) issues.push(r.url() + " " + r.status());
  });
  for (const [width, height] of [
    [360, 740],
    [390, 844],
    [768, 1024],
    [1024, 640],
    [1440, 900],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(base, { waitUntil: "networkidle" });
    await inspect(page);
    const tie = page.locator(".hero-tie");
    assert(await tie.evaluate((i) => i.complete && i.naturalWidth > 0));
    const bounds = await tie.boundingBox();
    assert(
      Math.abs(bounds.x + bounds.width / 2 - width / 2) < 2,
      "centered tie",
    );
    await page.screenshot({ path: `${output}/hero-${width}.png` });
    const original = await page
      .locator(".monogram span")
      .first()
      .evaluate((e) => getComputedStyle(e).transform);
    const startY = bounds.y;
    for (const y of [75, 180, 420, height + 180, 420, 75, 0]) {
      await page.evaluate((y) => window.scrollTo(0, y), y);
      await page.waitForTimeout(65);
      if (y === 75 && width > 820)
        assert(
          Math.abs((await tie.boundingBox()).y - startY) < 12,
          "temporary desktop tie anchor",
        );
      if (y === 420 && width > 820)
        assert.notEqual(
          await page
            .locator(".monogram span")
            .first()
            .evaluate((e) => getComputedStyle(e).transform),
          original,
        );
      if (y === 180 && width === 1440)
        await page.screenshot({ path: output + "/scroll-transition.png" });
    }
    assert.equal(
      await page
        .locator(".monogram span")
        .first()
        .evaluate((e) => getComputedStyle(e).transform),
      original,
    );
    if (width === 390 || width === 1440) {
      await page.screenshot({
        path: `${output}/homepage-${width}.png`,
        fullPage: true,
      });
      await audit(page);
    }
    if (width <= 820) {
      await page.getByRole("button", { name: "Open menu" }).click();
      await page.keyboard.press("Escape");
      assert(
        await page
          .getByRole("button", { name: "Open menu" })
          .evaluate((e) => e === document.activeElement),
      );
      await page.getByRole("button", { name: "Open menu" }).click();
      await page
        .getByRole("navigation", { name: "Mobile navigation" })
        .getByText("FAQs")
        .click();
    } else {
      await page
        .getByRole("navigation", { name: "Main navigation" })
        .getByText("FAQs")
        .click();
    }
    await page
      .locator("summary")
      .filter({ hasText: "Which documents" })
      .click();
    assert(await page.getByText("Accepted documents are").isVisible());
    await page.locator(".nav-cta").click();
    await page.waitForURL("**/registration/");
    await inspect(page);
    for (const n of [3, 4, 5]) {
      await page.getByRole("radio", { name: String(n), exact: true }).check();
      const totals = await page.locator(".totals strong").allTextContents();
      assert.deepEqual(
        totals,
        [2500 * n, 3000 * n].map(
          (amount) => "PKR " + amount.toLocaleString("en-GB"),
        ),
      );
    }
    if (width === 390 || width === 1440) {
      await audit(page);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(80);
      await page.screenshot({
        path: `${output}/registration-${width}.png`,
        fullPage: true,
      });
    }
    await page.getByRole("link", { name: "Back to the summit" }).click();
    console.log(
      width +
        " × " +
        height +
        " passed homepage, motion, navigation and team fee checks.",
    );
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(base, { waitUntil: "networkidle" });
  assert.equal(
    await page
      .locator(".monument")
      .evaluate((e) => getComputedStyle(e).position),
    "relative",
  );
  await page.evaluate(() => window.scrollTo(0, 250));
  await page.waitForTimeout(80);
  assert.equal(
    await page
      .locator(".monogram span")
      .first()
      .evaluate((e) => getComputedStyle(e).transform),
    "none",
  );
  for (const [time, label] of [
    ["2026-12-15T18:59:59Z", "Early bird deadline in"],
    ["2026-12-15T19:00:00Z", "Registration deadline in"],
    ["2026-12-17T18:59:59Z", "Registration deadline in"],
    ["2026-12-17T19:00:00Z", "Registration closed"],
  ]) {
    await page.clock.setFixedTime(new Date(time));
    await page.reload({ waitUntil: "networkidle" });
    assert.equal(await page.locator(".clock .mono").textContent(), label);
  }
  assert.deepEqual(issues, []);
  console.log(
    "Reduced motion, Karachi boundaries, browser errors and accessibility checks passed.",
  );
} finally {
  await browser.close();
}
