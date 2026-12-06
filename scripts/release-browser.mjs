import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, mkdtemp, readdir } from "node:fs/promises";
import { join, extname } from "node:path";
import { tmpdir } from "node:os";
import { chromium } from "playwright";
import { build } from "vite";

const site = "https://www.balochistanyes.site";
const project = "https://rhmekfoitvdvsceffano.supabase.co";
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const browser = await chromium.launch({
  executablePath: existsSync(chrome) ? chrome : undefined,
});
try {
  for (const configured of [false, true]) {
    const dir = await mkdtemp(join(tmpdir(), "byes-release-"));
    await build({
      logLevel: "error",
      build: { outDir: dir },
      define: {
        "import.meta.env.VITE_PROD_ACCOUNTS": JSON.stringify("true"),
        "import.meta.env.VITE_PROD_SUPABASE_URL": JSON.stringify(project),
        "import.meta.env.VITE_PROD_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(
          configured ? "sb_publishable_release_check" : "",
        ),
      },
    });
    for (const file of await readdir(join(dir, "assets"))) {
      if (file.endsWith(".js"))
        assert(
          !/vtzhmwkhysgnrkhfbsug|sb_secret_[a-zA-Z0-9_-]{10,}|@example.invalid|SUPABASE_SERVICE_ROLE_KEY/.test(
            await readFile(join(dir, "assets", file), "utf8"),
          ),
          "Unexpected production bundle content",
        );
    }
    const headers = Object.fromEntries(
      JSON.parse(await readFile("vercel.json", "utf8")).headers[0].headers.map(
        (h) => [h.key, h.value],
      ),
    );
    for (const origin of [
      site,
      "https://balochistanyes.site",
      "https://byes-website-25.vercel.app",
      "https://byes-preview.vercel.app",
      "https://other.example.invalid",
    ]) {
      const page = await browser.newPage();
      const external = [];
      await page.route("**/*", async (route) => {
        const u = new URL(route.request().url());
        if (u.origin !== origin) {
          external.push(u);
          return route.fulfill({ status: 200, body: "Intercepted OAuth" });
        }
        const path = join(
          dir,
          u.pathname + (u.pathname.endsWith("/") ? "index.html" : ""),
        );
        const type = {
          ".html": "text/html",
          ".js": "application/javascript",
          ".css": "text/css",
          ".woff": "font/woff",
          ".woff2": "font/woff2",
          ".svg": "image/svg+xml",
          ".png": "image/png",
          ".webp": "image/webp",
        }[extname(path)];
        await route.fulfill({
          body: await readFile(path),
          headers,
          contentType: type,
        });
      });
      await page.goto(origin + "/login/");
      if (configured && origin === site) {
        await page
          .getByRole("button", { name: "Continue with Google" })
          .click();
        await page.waitForURL(project + "/auth/v1/authorize**");
        assert.equal(
          external[0].searchParams.get("redirect_to"),
          site + "/auth/callback/",
        );
        assert.equal(external[0].searchParams.get("provider"), "google");
      } else {
        for (const path of ["login", "portal", "admin", "auth/callback"]) {
          await page.goto(origin + "/" + path + "/");
          await page
            .getByText("Account access is currently unavailable", {
              exact: false,
            })
            .waitFor();
        }
        assert.equal(external.length, 0);
      }
      await page.close();
    }
  }
  console.log(
    "Compiled release passed exact origin, Google callback, CSP, missing configuration and preview isolation checks.",
  );
} finally {
  await browser.close();
}
