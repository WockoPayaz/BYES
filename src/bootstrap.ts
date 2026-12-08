import { accountsEnabled, project, publishableKey } from "./accountConfig";
interface Info {
  capacity: number;
  confirmedSeats?: number;
  registeredSeats?: number;
  plannedSeats?: number;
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
  document.getElementById("root")!.innerHTML =
    '<div class="byes-load-error" role="alert"><img src="/brand/byes-cream.png" alt="BYES"><h1>Registration information unavailable</h1><p>Please refresh the page to try again.</p><p><a href="">Try again</a> · <a href="/portal/">Existing applications</a> · <a href="/privacy/">Privacy</a></p></div>';
});
