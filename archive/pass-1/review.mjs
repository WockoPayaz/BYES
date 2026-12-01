import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";

const base = process.env.BYES_URL || "http://127.0.0.1:5174";
const channels = process.argv.slice(2);
const concepts = channels.length ? channels : Array.from("1234");
const output = "output/playwright/tie-series";
await mkdir(output, { recursive: true });
const installedChrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const browser = await chromium.launch({
  executablePath:
    process.env.BYES_BROWSER ||
    (existsSync(installedChrome) ? installedChrome : undefined),
});
try {
  for (const concept of concepts) {
    assert(/^[1-4]$/.test(concept));
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    const issues = [];
    page.on("pageerror", (error) => issues.push(error.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") issues.push(msg.text());
    });
    page.on("response", (res) => {
      if (res.status() >= 400) issues.push(res.status() + " " + res.url());
    });
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: width < 500 ? 844 : 930 });
      await page.goto(base + "/design?concept=" + concept, {
        waitUntil: "networkidle",
      });
      await page.locator("h1").waitFor();
      assert.equal(await page.locator("#direction").inputValue(), concept);
      const tie = page.getByRole("img", { name: "Sculptural red origami necktie" });
      await tie.waitFor();
      const tieBounds = await tie.boundingBox();
      assert(tieBounds && tieBounds.height > 145 && tieBounds.y < page.viewportSize().height, "Visible hero tie at " + width);
      await page.evaluate(() => document.fonts.ready);
      const problems = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - innerWidth,
        broken: Array.from(document.images).some(
          (img) => !img.complete || !img.naturalWidth,
        ),
      }));
      assert.deepEqual(
        problems,
        { overflow: 0, broken: false },
        concept + " at " + width,
      );
      if (width === 390 || width === 1440) {
        await page.screenshot({
          path: `${output}/${concept}-${width}.png`,
          fullPage: true,
          animations: "disabled",
        });
        const audit = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze();
        for (const v of audit.violations)
          issues.push(
            v.id + " " + v.nodes.map((n) => n.target.join(" ")).join(", "),
          );
      }
      if (width === 390) {
        const cta = page.locator(".cta");
        await cta.click();
        await page.getByRole("dialog").waitFor();
        await page.keyboard.press("Escape");
        await page.getByRole("dialog").waitFor({ state: "detached" });
        assert(
          await cta.evaluate((el) => el === document.activeElement),
          "Return focus after dismissing preview",
        );
        await page.getByRole("button", { name: "Open menu" }).click();
        await page
          .getByRole("navigation", { name: "Mobile navigation" })
          .getByRole("button", { name: "FAQs" })
          .click();
        await page.getByText("Who can take part?").click();
        await page.getByRole("button", { name: "Close dialog" }).click();
      }
    }
    const next = String((Number(concept) % 4) + 1);
    await page.locator("#direction").selectOption(next);
    await page.waitForURL("**/design?concept=" + next);
    await page.locator("main h1").waitFor();
    assert.equal(await page.locator("#direction").inputValue(), next);
    await context.close();
    assert.deepEqual(issues, [], concept + " browser review");
    console.log(
      concept +
        " passed all five widths, asset, console, dialog and accessibility checks.",
    );
  }
} finally {
  await browser.close();
}
