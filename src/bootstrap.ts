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
    '<p>Registration information is temporarily unavailable. Please refresh. <a href="/portal/">Existing applications</a> · <a href="/privacy/">Privacy</a></p>';
});
