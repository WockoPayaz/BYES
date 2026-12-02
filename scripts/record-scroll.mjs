import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const b = await chromium.launch({
  executablePath:
    process.env.BYES_BROWSER || (existsSync(chrome) ? chrome : undefined),
});
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  await p.goto(process.env.BYES_URL || "http://127.0.0.1:4175", {
    waitUntil: "networkidle",
  });
  const session = await p.context().newCDPSession(p),
    frames = [];
  session.on("Page.screencastFrame", (frame) => {
    frames.push({ data: frame.data, time: frame.metadata.timestamp });
    void session.send("Page.screencastFrameAck", {
      sessionId: frame.sessionId,
    });
  });
  await session.send("Page.startScreencast", {
    format: "jpeg",
    quality: 78,
    maxWidth: 800,
    maxHeight: 500,
  });
  for (const direction of [1, -1]) {
    for (let i = 0; i < 50; i++) {
      await p.mouse.wheel(0, 15 * direction);
      await p.waitForTimeout(18);
    }
    await p.waitForTimeout(300);
  }
  await session.send("Page.stopScreencast");
  // Encode after input stops so decoding and video compression do not affect scrolling.
  const webm = await p.evaluate(async (frames) => {
    const canvas = document.createElement("canvas");
    canvas.width = 800;
    canvas.height = 500;
    const ctx = canvas.getContext("2d"),
      recorder = new MediaRecorder(canvas.captureStream(30), {
        mimeType: "video/webm",
      });
    const complete = new Promise((resolve) => {
      recorder.ondataavailable = async (e) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(",")[1]);
        reader.readAsDataURL(e.data);
      };
    });
    recorder.start();
    const start = performance.now();
    for (const frame of frames) {
      const img = new Image();
      img.src = "data:image/jpeg;base64," + frame.data;
      await img.decode();
      await new Promise((r) =>
        setTimeout(
          r,
          Math.max(
            0,
            (frame.time - frames[0].time) * 1000 - (performance.now() - start),
          ),
        ),
      );
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    }
    await new Promise((r) => setTimeout(r, 200));
    recorder.stop();
    return complete;
  }, frames);
  await writeFile(
    "output/playwright/pass-2.5.2/" +
      (process.env.BYES_PROFILE || "after") +
      "-scroll.webm",
    Buffer.from(webm, "base64"),
  );
  console.log(frames.length + " Chrome screencast frames");
} finally {
  await b.close();
}
