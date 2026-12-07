import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";

export async function checkPayments(staff, leader) {
  const dir = "output/playwright/pass-6";
  await mkdir(dir, { recursive: true });
  await leader
    .getByText("The organizer will provide bank instructions here.")
    .waitFor();
  await staff.reload();
  await staff
    .getByRole("button", { name: "Bank account", exact: true })
    .click();
  for (const [label, value] of Object.entries({
    "Bank name": "Synthetic Test Bank",
    "Account holder": "Example organizer",
    IBAN: "PK00TEST0000000000000000",
    "Payment instructions":
      "Transfer the locked team fee once. Include the team ID in the transfer description.",
  }))
    await staff.getByLabel(label, { exact: true }).fill(value);
  await staff.getByRole("button", { name: "Save instructions" }).click();
  await staff.getByText("Bank instructions saved.").waitFor();
  await leader.setViewportSize({ width: 390, height: 844 });
  await leader.reload();
  await leader.getByLabel("Transaction reference").fill("EXAMPLE-TRANSFER");
  await leader.getByLabel("Transferred amount").fill("7500");
  await leader.getByLabel("Transaction date").fill("2026-12-01");
  await leader.getByLabel("Payment method").selectOption("JazzCash");
  const png = await leader.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 320;
    c.height = 120;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 320, 120);
    ctx.fillStyle = "black";
    ctx.font = "18px sans-serif";
    ctx.fillText("Synthetic transfer · PKR 7,500", 12, 55);
    return c.toDataURL().split(",")[1];
  });
  await leader.getByLabel("Receipt image", { exact: true }).setInputFiles({
    name: "synthetic.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  });
  await leader
    .getByRole("img", { name: "Transfer receipt for readability check" })
    .waitFor();
  assert(
    await leader.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await leader.screenshot({
    path: dir + "/participant-phone.png",
    fullPage: true,
  });
  await leader.route("**/functions/v1/registration-proof", async (route) => {
    if (route.request().headers()["x-operation"] === "receipt-upload") {
      await route.abort();
      await leader.unroute("**/functions/v1/registration-proof");
    } else await route.continue();
  });
  await leader.getByRole("button", { name: "Submit transfer" }).click();
  await leader.getByRole("button", { name: "Retry submission" }).click();
  await leader.getByText("Transfer submitted for finance review.").waitFor();
  await staff.setViewportSize({ width: 1440, height: 1000 });
  await staff.getByRole("button", { name: "Finance", exact: true }).click();
  const team = staff.getByRole("button", { name: "Koh-e-Murad Team" });
  await team.waitFor();
  await staff.screenshot({
    path: dir + "/finance-desktop.png",
    fullPage: true,
  });
  const downloaded = staff.waitForEvent("download");
  await staff.getByRole("button", { name: "Export financial CSV" }).click();
  assert.match(
    await readFile(await (await downloaded).path(), "utf8"),
    /EXAMPLE-TRANSFER/,
  );
  await team.click();
  await staff.getByRole("button", { name: "Preview receipt" }).click();
  await staff.getByAltText("Transfer receipt for readability check").waitFor();
  await staff.setViewportSize({ width: 390, height: 844 });
  assert(
    await staff.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await staff.screenshot({ path: dir + "/review-phone.png", fullPage: true });
  await staff.getByLabel("Credit shown in bank records").fill("7500");
  await staff
    .getByLabel("Reference shown in bank records")
    .fill("FIXTURE-CREDIT");
  await staff.getByRole("checkbox").check();
  await staff
    .getByLabel("Reason", { exact: true })
    .fill("Synthetic bank credit verified.");
  await staff.getByRole("button", { name: "Save review" }).click();
  await staff.getByRole("heading", { name: "Finance", exact: true }).waitFor();
  await leader.reload();
  await leader
    .getByText("Synthetic bank credit verified.", { exact: true })
    .first()
    .waitFor();
  const communicationDir = "output/playwright/pass-7";
  await mkdir(communicationDir, { recursive: true });
  const downloadConfirmation = leader.waitForEvent("download");
  await leader
    .getByRole("button", { name: "Download admission pass" })
    .click();
  const pass=await downloadConfirmation;
  assert.match(pass.suggestedFilename(),/^BYES26-.*-admission.pdf$/);
  assert.equal((await readFile(await pass.path())).subarray(0,5).toString(),"%PDF-");
  if(process.env.BYES_TEST_PASS)await pass.saveAs(process.env.BYES_TEST_PASS);
  await staff
    .getByRole("button", { name: "Communications", exact: true })
    .click();
  await staff.getByLabel("Audience").selectOption("confirmed");
  await staff.getByLabel("Title", { exact: true }).fill("Arrival information");
  await staff
    .getByLabel("Message", { exact: true })
    .fill(
      "Your confirmed team can check this portal for arrival instructions.",
    );
  await staff.getByRole("button", { name: "Save draft" }).click();
  await staff.getByRole("button", { name: "Preview recipients" }).click();
  await staff.getByRole("button", { name: /Confirm publication/ }).click();
  await staff.getByText(/portal notifications/).waitFor();
  await staff.setViewportSize({ width: 1440, height: 1000 });
  await staff.screenshot({
    path: communicationDir + "/announcements.png",
    fullPage: true,
  });
  await leader.reload();
  await leader.getByText("Arrival information", { exact: true }).waitFor();
  await leader.getByRole("button", { name: "Mark all as read" }).click();
  await leader.getByText("Notifications · 0 unread").waitFor();
  await leader.screenshot({
    path: communicationDir + "/confirmed-phone.png",
    fullPage: true,
  });
  console.log(
    "Published announcement, persistent notification centre and confirmed download passed.",
  );
  console.log(
    "Mobile receipt upload, interrupted retry, private preview, scoped export, manual confirmation and notification passed.",
  );
}
