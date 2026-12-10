import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";

export async function checkAcademics(page, api, origin) {
  const tables = { study_resources: [], itinerary_sessions: [] };
  const document = await PDFDocument.create();
  document.addPage();
  const pdf = Buffer.from(await document.save());
  let uploaded = false;
  await page.route(api + "/rest/v1/rpc/my_staff_roles", (r) =>
    r.fulfill({ json: ["academics_manager"] }),
  );
  await page.route(api + "/rest/v1/*", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const rows = tables[url.pathname.split("/").pop()];
    if (!rows) return route.fallback();
    if (req.method() === "GET")
      return route.fulfill({
        json: url.searchParams.has("published")
          ? rows.filter((r) => r.published)
          : rows,
      });
    const payload = req.postDataJSON();
    const row =
      req.method() === "POST"
        ? { id: randomUUID(), revision: 0, ...payload }
        : rows.find((r) => "eq." + r.id === url.searchParams.get("id"));
    assert(row);
    if (req.method() === "POST") rows.push(row);
    else {
      assert.equal(url.searchParams.get("revision"), "eq." + row.revision);
      Object.assign(row, payload);
      row.revision++;
    }
    return route.fulfill({ json: row });
  });
  await page.route(api + "/storage/v1/object/**", async (route) => {
    if (route.request().method() === "POST") {
      assert(route.request().postDataBuffer().includes(pdf));
      uploaded = true;
      return route.fulfill({ json: { Key: "fixture" } });
    }
    assert(uploaded);
    return route.fulfill({ contentType: "application/pdf", body: pdf });
  });
  await page.goto(origin + "/admin/");
  await page.getByLabel("Title", { exact: true }).fill("PDF fixture");
  await page
    .getByLabel("Competition", { exact: true })
    .selectOption("Investomania");
  await page.getByLabel("Source", { exact: true }).selectOption("pdf");
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "fixture.pdf",
      mimeType: "application/pdf",
      buffer: pdf,
    });
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.getByText("Draft saved.", { exact: true }).waitFor();
  assert(uploaded);
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.getByRole("button", { name: "Publish approved entry" }).click();
  await page.getByText("Entry published.", { exact: true }).waitFor();
  await page.getByLabel("Dashboard section").selectOption("itinerary");
  await page.getByLabel("Title", { exact: true }).fill("Session fixture");
  await page.getByLabel("Date", { exact: true }).fill("2026-12-22");
  await page.getByLabel("Start time (PKT)").fill("10:30");
  await page.getByLabel("Session type").fill("Fixture");
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.getByRole("button", { name: "Publish approved entry" }).click();
  await page.getByText("Entry published.", { exact: true }).waitFor();
  await page.goto(origin + "/");
  await page.locator("#itinerary").getByText("Session fixture").waitFor();
  const downloading = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download PDF fixture (PDF)" })
    .click();
  assert((await readFile(await (await downloading).path())).equals(pdf));
  await page.goto(origin + "/admin/");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Title", { exact: true }).fill("Edited fixture");
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.getByText("Draft saved.", { exact: true }).waitFor();
  await page.getByLabel("Dashboard section").selectOption("itinerary");
  await page.getByRole("button", { name: "Unpublish", exact: true }).click();
  await page.getByText("Entry unpublished.", { exact: true }).waitFor();
  await page.goto(origin + "/");
  await page.getByText("Schedule forthcoming").waitFor();
  assert.equal(tables.study_resources[0].published, false);
  assert.equal(tables.itinerary_sessions[0].published, false);
  await page.goto(origin + "/admin/");
}
