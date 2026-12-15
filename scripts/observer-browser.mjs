import { strict as assert } from "node:assert";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdir, readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { PDFDocument } from "pdf-lib";

const output = process.env.BYES_OUTPUT;
const row = {
  id: randomUUID(), code: "OBS-0123456789AB",
  full_name: "Sam Example", email: "sam+1@example.invalid", phone: "+923000000000",
  fee_pkr: 2000, registered_at: "2026-12-15T11:00:00Z", verified_at: null, sent_at: null,
};
const token = "OBS-" + randomUUID();

async function inspect(page, label) {
  await page.evaluate(() => document.fonts.ready);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (output) {
    await mkdir(output, { recursive: true });
    await page.screenshot({ path: output + "/" + label + ".png", fullPage: true });
  }
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  assert.deepEqual(result.violations.map(v => [v.id, v.nodes.map(n => n.target)]), []);
}

export async function checkGuest(page, origin, api) {
  const path = api + "/rest/v1/rpc/register_observer";
  let calls = 0;
  await page.route(path, async route => {
    calls++;
    const request = route.request();
    assert.equal(request.headers().authorization, undefined);
    assert.equal(request.headers().apikey, "sb_publishable_fixture");
    assert.deepEqual(request.postDataJSON(), {full_name:row.full_name, email:row.email, phone:row.phone});
    if (calls === 1) return route.abort();
    return route.fulfill({ json: calls === 2 ? "received" : "closed" });
  });
  await page.clock.setFixedTime(new Date("2026-12-15T12:00:00Z"));
  await page.goto(origin);
  await page.locator(".observer-strip a").click();
  const submit = page.getByRole("button", { name: "Register as an observer" });
  await submit.waitFor();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({width,height:900});
    await inspect(page, "observer-" + width);
  }
  await page.getByRole("link", { name: "Team entry" }).click();
  await page.getByRole("heading", { name: "Team fee calculator" }).waitFor();
  await page.getByRole("link", { name: /Solo observer PKR 2,000/ }).click();
  await page.setViewportSize({width:390,height:844});
  const fill = async () => {
    await page.getByLabel("Full name", {exact:false}).fill(row.full_name);
    await page.getByLabel("Email address").fill(row.email);
    await page.getByLabel("Phone number").fill("+92 300 0000000");
  };
  await fill();
  await page.getByLabel("Phone number").fill("--------");
  await submit.click();
  await page.getByRole("alert").filter({hasText:"7 to 15"}).waitFor();
  assert.equal(calls, 0);
  await fill();
  await submit.click();
  await page.getByRole("alert").filter({hasText:"try again"}).waitFor();
  await submit.click();
  await page.getByRole("heading", {name:"Registration received"}).waitFor();
  await page.getByText(row.email).waitFor();
  await inspect(page,"received");
  await page.reload();
  await fill();
  await submit.click();
  await page.getByText("Registration is closed").waitFor();
  assert.equal(calls,3);
  await page.unroute(path);
  await page.setViewportSize({width:1440,height:900});
  console.log("Observer guest form, validation, retry, closure and accessibility passed.");
}

export async function checkObserverStaff(page, origin, api) {
  const rpc = api + "/rest/v1/rpc/";
  const staff = async route => {
    const method = route.request().url().split("/").at(-1);
    const json = body => route.fulfill({json:body});
    if (method === "my_staff_roles") return json(["super_admin","check_in_officer"]);
    const { operation, params, lookup } = route.request().postDataJSON();
    if (method === "admin_read") return json(operation === "summary" ? {} : {rows:[], total:0});
    if (method === "event_day") return json({teams:[], members:0, cards:0, present:0});
    if (method === "observer_admission") {
      assert.equal(lookup,operation === "scan" ? token.toUpperCase() : row.code);
      return json({observer:true,team:"Solo observer",fee:2000,registration:row.code,
        members:[{id:row.id,name:row.full_name,arrived:operation==="attend" ? row.sent_at : null}]});
    }
    assert.equal(method,"observer_admin");
    if (operation === "list") return json({rows:[row],total:1});
    assert.equal(params.id, row.id);
    if (operation === "verify") {
      assert.deepEqual(params,{checked:true,amount:2000,reference:"TEST-1",id:row.id});
      row.verified_at = row.registered_at;
      return json(true);
    }
    if (operation === "pass") return json({observer:true,token,registration:row.code,
      confirmed:row.verified_at,fee:2000,members:[{name:row.full_name,leader:false}]});
    assert.equal(operation,"sent");
    row.sent_at = row.verified_at;
    return json(true);
  };
  await page.route(rpc+"**",staff);
  await page.goto(origin+"/admin/");
  const button = name => page.getByRole("button",{name,exact:true});
  await button("Observers").click();
  await page.getByText("Verify payment").click();
  await page.getByLabel("Bank reference").fill("TEST-1");
  await page.getByLabel("Credit in PKR").fill("2000");
  await page.getByRole("checkbox").check();
  await button("Confirm payment").click();
  await button("Download pass").waitFor();
  await inspect(page,"staff");
  await page.setViewportSize({width:390,height:844});
  await inspect(page,"staff-phone");
  const download = page.waitForEvent("download");
  await button("Download pass").click();
  const file = await download;
  assert.equal(file.suggestedFilename(), row.code + "-admission.pdf");
  const pdf = await PDFDocument.load(await readFile(await file.path()));
  assert.equal(pdf.getPageCount(),1);
  if (output) await file.saveAs(output+"/sample.pdf");
  page.once("dialog",d => d.accept());
  await button("Mark as emailed").click();
  await page.getByText(/Pass emailed on/).waitFor();
  await page.getByLabel("Dashboard section").selectOption("check-in");
  // Present the QR cropped from the actual admission PDF to the browser scanner.
  const qr = execFileSync("pdftoppm", [
    "-singlefile", "-r", "144", "-x", "796", "-y", "322", "-W", "330", "-H", "330",
    "-png", await file.path(),
  ]);
  await page.evaluate(async data => {
    const img = new Image();
    img.src = "data:image/png;base64," + data;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 330;
    const draw = () => canvas.getContext("2d").drawImage(img, 0, 0);
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      configurable: true,
      value: async () => {
        const stream = canvas.captureStream(12);
        const timer = setInterval(() => stream.active ? draw() : clearInterval(timer), 100);
        return stream;
      },
    });
  }, qr.toString("base64"));
  await button("Scan pass QR").click();
  await button("Check in " + row.full_name).waitFor();
  await page.getByLabel("Registration ID", {exact:true}).fill(row.code);
  await button("Look up ID").click();
  await button("Check in " + row.full_name).click();
  await page.getByText(row.full_name+" checked in.").waitFor();
  assert.equal(await button("Record ID collection").count(),0);
  await page.unroute(rpc+"**",staff);
  console.log("Observer dashboard, credit verification, PDF download, email tracking and check-in passed.");
}
