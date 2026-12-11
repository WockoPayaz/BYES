import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";

export function registrationFixture(email) {
  const blank = () => ({
    id: randomUUID(),
    name: "",
    dob: "",
    grade: "",
    enrollment: "",
    institution: "",
    contact: "",
    kind: null,
  });
  const data = {
    email,
    open: true,
    min: 3,
    max: 5,
    unit: 2500,
    application: null,
  };
  let failSave = false,
    loseResponse = false,
    failUpload = true;
  return {
    get data() {
      return data;
    },
    failReplacement() {
      failUpload = true;
    },
    interrupt() {
      failSave = true;
    },
    loseResponse() {
      loseResponse = true;
    },
    async handle(route) {
      const req = route.request(),
        url = new URL(req.url());
      const json = (body) => route.fulfill({ json: body });
      if (url.pathname.endsWith("/registration")) {
        const body = req.postDataJSON();
        if (body.action === "restart") {
          assert.equal(body.payload.team, data.application.team);
          assert.equal(data.application.state, "cancelled");
          data.remaining--;
          data.application = null;
        }
        if (["start", "restart"].includes(body.action) && !data.application)
          data.application = {
            team: randomUUID(),
            name: "",
            phone: "",
            state: "draft",
            code: null,
            revision: 0,
            resumeStep: null,
            total: null,
            submitted: null,
            members: Array.from({ length: 3 }, blank),
            timeline: [{ state: "draft", at: "2026-12-03T09:00:00Z" }],
          };
        const app = data.application;
        if (body.action === "step") {
          assert.equal(body.expected, app.revision);
          app.resumeStep = body.payload.step;
        }
        if (body.action === "save") {
          if (failSave) {
            failSave = false;
            return route.fulfill({
              status: 503,
              json: { message: "Unavailable" },
            });
          }
          assert.equal(body.expected, app.revision);
          const payload = body.payload;
          app.name = payload.name;
          app.phone = payload.phone;
          app.members = payload.members.map((m, i) => ({
            ...blank(),
            ...app.members[i],
            ...m,
          }));
          app.revision++;
          if (loseResponse) {
            loseResponse = false;
            return route.abort();
          }
        }
        if (body.action === "submit") {
          assert.equal(body.expected, app.revision);
          assert.equal(body.payload.authority, true);
          assert(app.members.every((m) => m.kind));
          Object.assign(app, {
            revision: app.revision + 1,
            state: "submitted",
            code: "BYES26-TEST",
            total: 7500,
            submitted: "2026-12-03T10:00:00Z",
          });
          app.timeline.push({ state: app.state, at: app.submitted });
        }
        return json(data);
      }
      if (url.pathname.endsWith("/registration-proof")) {
        const h = req.headers(),
          m = data.application.members.find((m) => m.id === h["x-member"]);
        assert(m);
        assert.equal(Number(h["x-revision"]), data.application.revision);
        if (h["x-operation"] === "upload") {
          if (failUpload) {
            failUpload = false;
            return route.abort();
          }
          await new Promise((resolve) => setTimeout(resolve, 200));
          assert(req.postDataBuffer().length > 100);
          m.kind = h["x-document-type"];
        } else if (h["x-operation"] === "remove") m.kind = null;
        else throw Error("Unexpected document operation");
        return json(++data.application.revision);
      }
      return false;
    },
  };
}

export async function checkWizard(p, fixture, signInAgain) {
  const output = "output/playwright/pass-4";
  await mkdir(output, { recursive: true });
  const widths = [360, 390, 768, 1024, 1440];
  async function inspect(step) {
    for (const width of widths) {
      await p.setViewportSize({ width, height: width < 600 ? 844 : 920 });
      await p.evaluate(() => document.fonts.ready);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "Overflow " + step + " " + width,
      );
      const primary = p.getByRole("button", {
        name: /Save and continue|Submit application/,
      });
      assert((await primary.boundingBox()).height >= 44);
      if (width === 390 || width === 1440)
        await p.screenshot({
          path: output + "/" + step + "-" + width + ".png",
          fullPage: true,
        });
    }
  }
  await p.getByRole("button", { name: "Start application" }).click();
  await p.getByLabel("Team name").fill("Koh-e-Murad");
  await p.getByLabel("Leader contact").fill("03000000000");
  await p.getByLabel("Team size").selectOption("4");
  await p.getByText("Saved", { exact: true }).waitFor();
  if (fixture.loseResponse) {
    fixture.loseResponse();
    await p.getByLabel("Team name").fill("Koh-e-Murad Collective");
    await p.getByText("Saved", { exact: true }).waitFor();
  }
  if (signInAgain) await signInAgain();
  await p.reload();
  await p.getByRole("button", { name: "Resume application" }).click();
  await p.getByRole("heading", { name: "Your participants" }).waitFor();
  await p.getByRole("navigation", { name: "Application steps" }).getByRole("button").first().click();
  assert.equal(
    await p.getByLabel("Team name").inputValue(),
    fixture.loseResponse ? "Koh-e-Murad Collective" : "Koh-e-Murad",
  );
  assert.equal(await p.getByLabel("Team size").inputValue(), "4");
  await p.getByLabel("Team size").selectOption("3");
  await p.getByText("Saved", { exact: true }).waitFor();
  fixture.interrupt();
  await p.getByLabel("Team name").fill("Koh-e-Murad Team");
  await p.getByRole("button", { name: "Retry save" }).click();
  await p.getByText("Saved", { exact: true }).waitFor();
  await inspect("team");
  const next = () =>
    p.getByRole("button", { name: "Save and continue" }).click();
  await next();
  for (const [i, name] of [
    "Amina Example",
    "Zain Example",
    "Mina Example",
  ].entries()) {
    await p.getByLabel("Full legal name").nth(i).fill(name);
    await p.getByLabel("Date of birth").nth(i).fill("2009-02-13");
    await p
      .getByLabel("Education status")
      .nth(i)
      .selectOption(["enrolled", "private", "not_enrolled"][i]);
    if (i < 2) await p.getByLabel("Grade / year").nth(i).fill("Year 12");
    if (!i)
      await p
        .getByLabel("Institution (optional)")
        .nth(i)
        .fill("Synthetic Academy");
    if (i) await p.getByLabel("Contact / WhatsApp").nth(i).fill("03000000001");
  }
  await p.getByText("Saved", { exact: true }).waitFor();
  await inspect("participants");
  await next();
  await inspect("documents");
  const doc = await p.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 520;
    c.height = 320;
    const g = c.getContext("2d");
    g.fillStyle = "#eee8db";
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "#162934";
    g.font = "28px sans-serif";
    g.fillText("Synthetic age document", 30, 80);
    g.font = "20px sans-serif";
    g.fillText("Test participant · 13 February 2009", 30, 150);
    return c.toDataURL("image/png").split(",")[1];
  });
  for (let i = 0; i < 3; i++) {
    const field = p.locator("fieldset.proof").nth(i);
    const file = field.locator("input[type=file]").first();
    if (!i) {
      await file.setInputFiles({
        name: "sample.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("fixture"),
      });
      await field.getByRole("alert").waitFor();
    }
    await file.setInputFiles({
      name: "synthetic.png",
      mimeType: "image/png",
      buffer: Buffer.from(doc, "base64"),
    });
    assert.equal(
      await field.getByRole("button", { name: "Upload photo" }).count(),
      0,
    );
    if (!i) await field.getByRole("button", { name: "Retry upload" }).click();
    if (!i) await field.getByText("B-form saved").waitFor();
  }
  await p
    .locator(".proof-status")
    .filter({ hasText: "saved securely" })
    .nth(2)
    .waitFor();
  if (fixture.failReplacement) {
    const field = p.locator("fieldset.proof").first();
    await field.locator("select").selectOption("CNIC");
    fixture.failReplacement();
    await field
      .locator("input[capture]")
      .setInputFiles({
        name: "replacement.png",
        mimeType: "image/png",
        buffer: Buffer.from(doc, "base64"),
      });
    await field.getByRole("alert").waitFor();
    assert.equal(fixture.data.application.members[0].kind, "B-form");
    assert(
      await p.getByRole("button", { name: "Save and continue" }).isDisabled(),
    );
    await field.getByRole("button", { name: "Retry upload" }).click();
    await field.getByText("CNIC saved securely").waitFor();
    assert.equal(fixture.data.application.members[0].kind, "CNIC");
  }
  await next();
  await inspect("review");
  await p.getByRole("checkbox").check();
  await p.getByRole("button", { name: "Submit application" }).click();
  await p.getByText(/^BYES26-(TEST|[0-9]+)$/).waitFor();
  await p.getByText("PKR 7,500", { exact: true }).waitFor();
  await p.screenshot({ path: output + "/submitted-1440.png", fullPage: true });
  assert(
    !(await p.evaluate(() =>
      JSON.stringify(localStorage).includes("Amina Example"),
    )),
  );
  console.log(
    "Four-step browser fixture passed at 360, 390, 768, 1024 and 1440 px, including refresh, failed autosave, photo retry and submission.",
  );
}
