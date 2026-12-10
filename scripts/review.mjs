import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";

const base = process.env.BYES_URL || "http://127.0.0.1:5174";
const output = process.env.BYES_OUTPUT || "output/playwright/pass-2.5.2";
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
  await page.locator("main h1").waitFor();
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
    [1280, 720],
    [1366, 768],
    [1440, 900],
    [1536, 864],
    [2560, 1440],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(base, { waitUntil: "networkidle" });
    await inspect(page);
    const tie = page.locator(".tie-origin img");
    const distance = () =>
      page.evaluate(
        () =>
          document.querySelector("#about").getBoundingClientRect().top -
          document.querySelector(".opening-sequence").getBoundingClientRect()
            .top,
      );
    const go = async (fraction) => {
      await page.evaluate(
        (y) => scrollTo(0, y),
        Math.round((await distance()) * fraction),
      );
      await page.waitForTimeout(100);
    };
    for (const mode of ["reduce", "no-preference"]) {
      await page.emulateMedia({ reducedMotion: mode });
      if (mode === "reduce") {
        await page.locator(".hero-tie").waitFor();
        assert.equal(await tie.count(), 0);
        continue;
      }
      await tie.waitFor();
      await go(0);
      const origin = await tie.boundingBox();
      assert(origin && Math.abs(origin.x + origin.width / 2 - width / 2) < 2);
      const frames = [];
      for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
        await go(fraction);
        const box = await tie.boundingBox();
        assert(
          box.y >= 0 && box.y + box.height <= height + 2,
          "tie stays on screen",
        );
        assert.equal(await page.locator(".opening-sequence img").count(), 1);
        if (fraction === 0.25) {
          assert(Math.abs(box.y - origin.y) < 2);
          assert(
            (await page.locator(".monogram span").first().boundingBox()).x <
              width * 0.15,
          );
        }
        if (fraction === 1) {
          const dock = await page.locator(".about-dock").boundingBox();
          for (const key of ["x", "y", "width"])
            assert(Math.abs(box[key] - dock[key]) < 2);
        }
        frames.push(box);
        if (mode === "no-preference")
          await page.screenshot({
            path: output + "/scene-" + width + "-" + fraction * 100 + ".png",
          });
      }
      for (const i of [2, 0, 3, 1, 0]) {
        await go(i / 4);
        const box = await tie.boundingBox();
        for (const key of ["x", "y", "width"])
          assert(Math.abs(box[key] - frames[i][key]) < 2, "reversible");
      }
    }
    await go(0.5);
    const beforeRefresh = await tie.boundingBox();
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForFunction(
      (x) =>
        Math.abs(
          document.querySelector(".tie-origin img").getBoundingClientRect().x -
            x,
        ) < 2,
      beforeRefresh.x,
      { timeout: 3200 },
    );
    await go(0);
    if (width === 390 || width === 1440) await audit(page);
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
    const answer = page.getByText("Accepted documents are");
    await answer.waitFor({ state: "visible" });
    await page.keyboard.press("Enter");
    await answer.waitFor({ state: "hidden" });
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
  await page.goto(base);
  await page.evaluate(() => scrollTo(0, 380));
  await page.setViewportSize({ width: 390, height: 740 });
  await page.locator(".tie-origin img").waitFor();
  await page.setViewportSize({ width: 1440, height: 780 });
  const control = page.getByRole("button", {
    name: "Reduce motion",
    exact: true,
  });
  await control.click();
  assert.equal(await control.getAttribute("aria-pressed"), "true");
  await page.reload({ waitUntil: "networkidle" });
  assert.equal(await page.locator(".tie-origin img").count(), 0);
  assert(await page.locator(".hero-tie").isVisible());
  await control.click();
  await page.locator(".tie-origin img").waitFor();
  const touch = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const phone = await touch.newPage();
  await phone.goto(base, { waitUntil: "networkidle" });
  const session = await touch.newCDPSession(phone);
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: 170, y: 650 }],
  });
  for (let y = 620; y >= 350; y -= 30) {
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: 170, y }],
    });
    await phone.waitForTimeout(22);
  }
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  assert(await phone.evaluate(() => scrollY > 100));
  assert(await phone.locator(".tie-origin img").isVisible());
  for (const zoom of [1.25, 1.5]) {
    await session.send("Emulation.setPageScaleFactor", {
      pageScaleFactor: zoom,
    });
    assert(
      Math.abs((await phone.evaluate(() => visualViewport.scale)) - zoom) <
        0.02,
    );
    await phone.evaluate(() => scrollTo(0, 0));
    await phone.waitForTimeout(80);
    const tie = await phone.locator(".tie-origin img").boundingBox();
    assert(Math.abs(tie.x + tie.width / 2 - 195) < 2);
  }
  await touch.close();
  for (const [time, label] of [
    ["2026-12-13T18:59:59Z", "Early bird deadline in"],
    ["2026-12-13T19:00:00Z", "Registration deadline in"],
    ["2026-12-18T18:59:59Z", "Registration deadline in"],
    ["2026-12-18T19:00:00Z", "Registration closed"],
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
