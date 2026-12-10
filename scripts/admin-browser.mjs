import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";

export async function checkAdmin({ page, leaderPage, team, endpoint, access }) {
  const directory = "output/playwright/pass-5";
  await mkdir(directory, { recursive: true });
  const call = async (name, body) =>
    fetch(endpoint + "rpc/" + name, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + access,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  const detail = async () => {
    const r = await call("admin_read", {
      operation: "detail",
      params: { team },
    });
    assert.equal(r.status, 200);
    return r.json();
  };
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("http://127.0.0.1:5174/admin/");
  const teamLink = page.getByRole("button", { name: "Koh-e-Murad Team" });
  await teamLink.waitFor();
  await page.getByText("Status and pricing breakdown").click();
  await page.screenshot({
    path: directory + "/dashboard-desktop.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Review queue", exact: true }).click();
  await teamLink.waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: directory + "/dashboard-phone.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByLabel("Search applications").fill("Amina Example");
  await page.getByRole("combobox", { name: /^Pricing/ }).selectOption("early");
  await teamLink.waitFor();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  const csv = await readFile(await (await download).path(), "utf8");
  assert.match(csv, /Koh-e-Murad Team/);
  assert.doesNotMatch(csv, /Amina|0300000|B-form|birth|object_id/);
  await page.getByRole("button", { name: "View Application" }).first().click();
  await page
    .getByRole("heading", { name: "Participant verification" })
    .waitFor();
  assert(
    await page
      .getByRole("button", { name: "Approve team", exact: true })
      .isDisabled(),
  );
  await page.getByRole("button", { name: "Preview document" }).first().click();
  await page.getByAltText("Private eligibility evidence").waitFor();
  await page.getByRole("button", { name: "Zoom in" }).click();
  await page.getByRole("button", { name: "Rotate 90°" }).click();
  await page.getByRole("button", { name: "Close preview" }).click();
  await page.screenshot({
    path: directory + "/review-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await page.screenshot({
    path: directory + "/review-phone.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Request correction" }).nth(1).click();
  await page
    .getByLabel(/^Reason/)
    .fill("Correct the spelling of the second participant’s name.");
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await page.getByText(/correction recorded\. Send all corrections when ready/).waitFor();
  await page.getByRole("button", { name: "Send all 1 correction" }).click();
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await page.getByText("Decision recorded.").waitFor();
  await leaderPage.reload();
  await leaderPage
    .locator(".correction")
    .getByText("Correct the spelling of the second participant’s name.")
    .waitFor();
  await leaderPage.screenshot({
    path: directory + "/portal-correction.png",
    fullPage: true,
  });
  await leaderPage.getByRole("button", { name: "Make Corrections" }).click();
  await leaderPage
    .getByRole("heading", { name: "Requested corrections" })
    .waitFor();
  const next = () =>
    leaderPage.getByRole("button", { name: "Save and continue" }).click();
  await leaderPage.getByLabel("Full legal name").nth(1).fill("Zayn Example");
  await next();
  await next();
  await leaderPage.getByRole("checkbox").check();
  await leaderPage
    .getByRole("button", { name: "Resubmit application" })
    .click();
  await leaderPage.getByText("Corrections resubmitted successfully.").waitFor();
  await leaderPage.getByText("Submitted", { exact: true }).first().waitFor();
  await page.reload();
  await teamLink.click();
  await page.getByRole("heading", { name: "Zayn Example" }).waitFor();
  await page
    .getByRole("button", { name: "Approve participant" })
    .first()
    .click();
  await page
    .getByLabel("Reason", { exact: true })
    .fill("Synthetic name and age verified.");
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await page.getByText("Approved", { exact: true }).first().waitFor();
  const d = await detail();
  const decision = {
    operation: "approved",
    params: {
      team,
      version: d.version,
      member: d.members[1].id,
      confirm: true,
      reason: "Synthetic evidence verified.",
    },
  };
  const race = await Promise.all([
    call("admin_decide", decision),
    call("admin_decide", decision),
  ]);
  assert.equal(race.filter((r) => r.ok).length, 1);
  assert.equal(
    (await race.find((r) => !r.ok).json()).message,
    "Application changed",
  );
  await page.reload();
  await teamLink.click();
  await page.getByRole("button", { name: "Approve participant" }).click();
  await page
    .getByLabel("Reason", { exact: true })
    .fill("Synthetic age verified.");
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await page.getByRole("button", { name: "Approve team", exact: true }).click();
  await page
    .getByLabel("Reason", { exact: false })
    .fill("All three participants verified.");
  await page.getByRole("button", { name: "Confirm decision" }).click();
  await page.getByText("Decision recorded.").waitFor();
  await leaderPage.reload();
  await leaderPage
    .getByRole("heading", { name: "Combined payment instructions" })
    .waitFor();
  await leaderPage.getByText("All three participants verified.").waitFor();
  await leaderPage.screenshot({
    path: directory + "/portal-approved.png",
    fullPage: true,
  });
  console.log(
    "Real local dashboard, scoped CSV, private preview, zoom, rotation, mobile approval, simultaneous review conflict, payment gate and persistent leader notification passed.",
  );
}
