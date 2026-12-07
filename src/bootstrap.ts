import { accountsEnabled, project, publishableKey } from "./accountConfig";
interface Info {
  capacity: number;
  confirmedSeats?: number;
  min: number;
  max: number;
  age: number;
  early: number;
  regular: number;
  earlyEnd: string;
  close: string;
  available: boolean;
}
declare global {
  interface Window {
    byesEdition?: Info;
  }
}
async function start() {
  try {
    if (localStorage.getItem("byes-reduce-motion") === "true")
      document.getElementById("byes-loader")?.setAttribute("data-reduced", "");
  } catch { /* Storage may be unavailable. */ }
  if (import.meta.env.PROD) {
    if (!accountsEnabled) throw Error();
    const r = await fetch(project + "/rest/v1/rpc/registration_info", {
      headers: { apikey: publishableKey },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw Error();
    const v: Info = await r.json();
    if (
      typeof v.available !== "boolean" ||
      ![
        v.min,
        v.max,
        v.age,
        v.capacity,
        v.early,
        v.regular,
        Date.parse(v.close),
        Date.parse(v.earlyEnd),
      ].every((x) => Number.isInteger(x) && x > 0) ||
      v.min > v.max
    )
      throw Error();
    window.byesEdition = v;
  }
  await import("./main");
}
start().catch(() => {
  document.getElementById("byes-loader")?.remove();
  const root = document.getElementById("root")!;
  root.innerHTML = '<section class="byes-load-error" role="alert"><strong>BYES 2026</strong><p>Registration information is temporarily unavailable. Please refresh.</p><button type="button">Try again</button><p><a href="/portal/">Existing applications</a> · <a href="/privacy/">Privacy</a></p></section>';
  root.querySelector("button")?.addEventListener("click", () => location.reload());
});
