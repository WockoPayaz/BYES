import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";

const label = process.env.BYES_PROFILE || "after";
const output = "output/playwright/pass-2.5.2";
await mkdir(output, { recursive: true });
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const browser = await chromium.launch({
  executablePath:
    process.env.BYES_BROWSER || (existsSync(chrome) ? chrome : undefined),
  headless: !process.env.BYES_HEADED,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  await page.goto(process.env.BYES_URL || "http://127.0.0.1:4175", {
    waitUntil: "networkidle",
  });
  await page.screenshot({ path: output + "/" + label + "-opening.png" });
  const artwork = await page.evaluate(async () => {
    const img = new Image();
    img.src = "/brand/origami-tie.webp";
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const rgba = ctx.getImageData(0, 0, img.width, img.height).data;
    let left = img.width,
      right = 0,
      weight = 0,
      sum = 0;
    for (let i = 3; i < rgba.length; i += 4) {
      const x = ((i - 3) / 4) % img.width;
      if (rgba[i] > 20) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        weight += rgba[i];
        sum += x * rgba[i];
      }
    }
    return { width: img.width, left, right, alphaCentroid: sum / weight };
  });
  const cdp = await page.context().newCDPSession(page);
  const events = [];
  cdp.on("Tracing.dataCollected", ({ value }) => {
    events.push(...value);
  });
  await cdp.send("Tracing.start", {
    categories: "devtools.timeline,benchmark",
    transferMode: "ReportEvents",
  });
  await page.evaluate(() => {
    window.samples = [];
    window.tasks = [];
    let last;
    const observer = new PerformanceObserver((list) =>
      window.tasks.push(...list.getEntries().map((e) => e.duration)),
    );
    observer.observe({ type: "longtask" });
    function frame(t) {
      if (last) window.samples.push(t - last);
      last = t;
      window.frameId = requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
  for (const [delta, count, delay] of [
    [4, 45, 16],
    [24, 15, 16],
    [-9, 35, 12],
    [110, 6, 20],
    [-65, 18, 17],
  ]) {
    for (let i = 0; i < count; i++) {
      await page.mouse.wheel(0, delta);
      await page.waitForTimeout(delay);
    }
    await page.waitForTimeout(130);
  }
  const timing = await page.evaluate(() => {
    cancelAnimationFrame(window.frameId);
    return { samples: window.samples, tasks: window.tasks };
  });
  const done = new Promise((resolve) =>
    cdp.once("Tracing.tracingComplete", resolve),
  );
  await cdp.send("Tracing.end");
  await done;
  const frames = timing.samples.sort((a, b) => a - b);
  const summary = {
    label,
    artwork,
    frames: frames.length,
    p50: frames[Math.floor(frames.length * 0.5)],
    p95: frames[Math.floor(frames.length * 0.95)],
    p99: frames[Math.floor(frames.length * 0.99)],
    over25ms: frames.filter((n) => n > 25).length,
    longTasks: timing.tasks,
    trace: {},
  };
  for (const name of ["Paint", "Layout", "UpdateLayoutTree", "DroppedFrame"]) {
    const matches = events.filter((e) => e.name === name);
    summary.trace[name] = {
      count: matches.length,
      ms: Math.round(matches.reduce((n, e) => n + (e.dur || 0), 0) / 1000),
    };
  }
  assert(frames.length > 40);
  console.log(summary);
  await writeFile(
    output + "/" + label + "-timing.json",
    JSON.stringify(summary, null, 2),
  );
} finally {
  await browser.close();
}
