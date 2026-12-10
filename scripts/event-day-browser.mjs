import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import QRCode from "qrcode";
import { PDFDocument } from "pdf-lib";

export async function checkEventDayUI(page, api, origin) {
  const token = randomUUID();
  const team = {
    team: "Event desk QA",
    registration: "BYES26-0001",
    fee: 7500,
    members: [
      {
        id: randomUUID(),
        name: "Volunteer Fixture",
        leader: true,
        arrived: null,
        collected: null,
      },
      {
        id: randomUUID(),
        name: "Second Fixture",
        leader: false,
        arrived: null,
        collected: null,
      },
    ],
  };
  let offline = false;
  await page.route(api + "/rest/v1/rpc/my_staff_roles", (r) =>
    r.fulfill({ json: ["check_in_officer"] }),
  );
  await page.route(api + "/rest/v1/rpc/event_day", (route) => {
    const { operation, term } = route.request().postDataJSON();
    if (offline) return route.abort();
    const present = team.members.filter((m) => m.arrived).length;
    if (operation === "overview")
      return route.fulfill({
        json: {
          members: 2,
          present,
          cards: 0,
          teams: [
            team.team,
            team.registration,
            ...team.members.map((m) => m.name),
          ].some((s) => s.toLowerCase().includes(term.toLowerCase()))
            ? [
                {
                  team: team.team,
                  registration_id: team.registration,
                  members: 2,
                  present,
                  cards: 0,
                },
              ]
            : [],
        },
      });
    if (operation.endsWith("_csv"))
      return route.fulfill({
        json: team.members.map((m) => [
          team.registration,
          team.team,
          m.name,
          operation === "attendance_csv" ? m.arrived : m.collected,
        ]),
      });
    if (term === token || term === team.registration)
      return route.fulfill({ json: team });
    return route.fulfill({
      status: 400,
      json: {
        message:
          operation === "scan"
            ? "Invalid pass QR"
            : term === "pending"
              ? "Confirmed registration and verified payment required"
              : "Registration ID not found",
      },
    });
  });
  await page.route(api + "/rest/v1/rpc/admission", (route) => {
    const { member_id } = route.request().postDataJSON();
    team.members.find((m) => m.id === member_id).arrived =
      new Date().toISOString();
    return route.fulfill({ json: team });
  });
  await page.goto(origin + "/admin/");
  await page.getByRole("heading", { name: "Check-in", exact: true }).waitFor();
  const file = await page.evaluate(
    async (d) => {
      const { renderPass } = await import("/src/auth/pass.ts");
      const blob = await renderPass(d);
      return await new Promise((resolve) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result.split(",")[1]);
        r.readAsDataURL(blob);
      });
    },
    { ...team, token, confirmed: "2026-12-20T12:00:00Z" },
  );
  const dir = await mkdtemp(join(tmpdir(), "byes-event-day-"));
  const path = join(dir, "pass.pdf"),
    image = join(dir, "pass");
  const bytes = Buffer.from(file, "base64");
  assert.equal((await PDFDocument.load(bytes)).getPageCount(), 1);
  await writeFile(path, bytes);
  execFileSync("pdftoppm", ["-singlefile", "-r", "100", "-png", path, image]);
  console.log("Rendered fixture pass at " + image + ".png");
  const png =
    "data:image/png;base64," +
    (await readFile(image + ".png")).toString("base64");
  async function camera(src, crop) {
    await page.evaluate(
      async ({ src, crop }) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 480;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, 480, 480);
        const scale = img.naturalWidth / 595.28;
        const draw = () =>
          crop
            ? ctx.drawImage(
                img,
                400 * scale,
                162 * scale,
                161 * scale,
                161 * scale,
                30,
                30,
                420,
                420,
              )
            : ctx.drawImage(img, 30, 30, 420, 420);
        draw();
        Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
          configurable: true,
          value: async () => {
            const stream = canvas.captureStream(12);
            const timer = setInterval(
              () => (stream.active ? draw() : clearInterval(timer)),
              100,
            );
            stream
              .getTracks()[0]
              .addEventListener("ended", () => clearInterval(timer), {
                once: true,
              });
            return stream;
          },
        });
      },
      { src, crop },
    );
    await page.getByRole("button", { name: "Scan pass QR" }).click();
  }
  await camera(await QRCode.toDataURL("invalid fixture"), false);
  await page.getByText(/Not a BYES QR code/).waitFor();
  await page.getByRole("button", { name: "Stop camera" }).click();
  await camera(png, true);
  await page.getByText(/Registration confirmed · Payment verified/).waitFor();
  for (const width of [360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert(
      await page
        .getByRole("button", { name: "Check in Volunteer Fixture" })
        .isVisible(),
    );
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const lookup = page.getByLabel("Registration ID", { exact: true });
  await lookup.fill("pending");
  await page.getByRole("button", { name: "Look up ID" }).click();
  await page.getByText(/Admission denied/).waitFor();
  await lookup.fill("missing");
  await page.getByRole("button", { name: "Look up ID" }).click();
  await page.getByText(/Registration ID not found/).waitFor();
  offline = true;
  await lookup.fill(team.registration);
  await page.getByRole("button", { name: "Look up ID" }).click();
  await page.getByText(/Lookup failed/).waitFor();
  offline = false;
  await page.getByRole("button", { name: "Retry lookup" }).click();
  await page
    .getByRole("button", { name: "Check in Volunteer Fixture" })
    .click();
  await page.getByText("Volunteer Fixture checked in.").waitFor();
  await page.getByLabel("Search teams or participants").fill("Second Fixture");
  await page
    .getByLabel("Team attendance", { exact: true })
    .selectOption("Partially checked in");
  await page.getByText("Partially checked in · 1/2 present").waitFor();
  await page
    .getByLabel("Team attendance", { exact: true })
    .selectOption("Absent");
  await page.getByText("No matching teams.").waitFor();
  for (const label of ["Attendance CSV", "ID card distribution CSV"]) {
    const downloading = page.waitForEvent("download");
    await page.getByRole("button", { name: label, exact: true }).click();
    const csv = await readFile(await (await downloading).path(), "utf8");
    assert(csv.includes("Volunteer Fixture"));
    assert(
      csv.includes(label === "Attendance CSV" ? "Checked in" : "Not collected"),
    );
  }
  console.log(
    "Generated pass QR scanned, invalid QR rejected, mobile lookup, retry and CSV checks passed.",
  );
}
