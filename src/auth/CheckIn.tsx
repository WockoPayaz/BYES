import { EventDayOverview } from "./EventDayOverview";
import { useEffect, useRef, useState } from "react";
import { client } from "./config";
import { price } from "../event";

type Team = {
  observer?: boolean;
  registration: string;
  team: string;
  fee: number;
  members: {
    id: string;
    name: string;
    leader: boolean;
    arrived: string | null;
    collected: string | null;
  }[];
};
const time = (value: string) =>
  new Date(value).toLocaleString("en-GB", {
    timeZone: "Asia/Karachi",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

function Camera({ finish }: { finish: (token: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let closed = false,
      stream: MediaStream | undefined,
      timer: number;
    const stop = () => {
      stream?.getTracks().forEach((t) => t.stop());
      window.clearTimeout(timer);
    };
    const fail = () => {
      stop();
      setError(
        "Camera unavailable. Allow camera access or enter the registration ID.",
      );
    };
    async function start() {
      const { default: decode } = await import("jsqr");
      if (closed) return;
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      if (closed) {
        stop();
        return;
      }
      const v = video.current!;
      v.srcObject = stream;
      await v.play();
      const canvas = document.createElement("canvas"),
        ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      function tick() {
        if (closed) return;
        try {
          if (v.readyState >= 2 && v.videoWidth) {
            const side = Math.min(v.videoWidth, v.videoHeight);
            const n = (canvas.width = canvas.height = Math.min(side, 720));
            ctx.drawImage(
              v,
              (v.videoWidth - side) / 2,
              (v.videoHeight - side) / 2,
              side,
              side,
              0,
              0,
              n,
              n,
            );
            const code = decode(ctx.getImageData(0, 0, n, n).data, n, n, {
              inversionAttempts: "dontInvert",
            });
            if (code) {
              if (
                !/^(?:OBS-)?[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(
                  code.data,
                )
              ) {
                setError(
                  "Not a BYES QR code. Centre the pass code in the frame.",
                );
              } else {
                stop();
                finish(code.data);
                return;
              }
            }
          }
          timer = window.setTimeout(tick, 180);
        } catch {
          fail();
        }
      }
      tick();
    }
    void start().catch(fail);
    return () => {
      closed = true;
      stop();
    };
  }, [finish]);
  return (
    <div>
      <video
        ref={video}
        muted
        playsInline
        aria-label="Centre the pass QR code in the camera frame"
      />
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export function CheckIn() {
  const [serial, setSerial] = useState(""),
    [team, setTeam] = useState<Team | null>(null);
  const [scan, setScan] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  const [revision, refresh] = useState(0);
  const lastLookup = useRef<{ op: string; value: string } | null>(null);
  const lock = useRef(false),
    desk = useRef<HTMLHeadingElement>(null);
  async function run(operation: string, lookup: string, member_id?: string) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setScan(false);
    setError("");
    setMessage("");
    if (!member_id) setTeam(null);
    lastLookup.current = {
      op: operation === "scan" ? "scan" : "search",
      value: lookup,
    };
    try {
      const { data, error } = /^OBS-/i.test(lookup)
        ? await client!.rpc("observer_admission", { operation, lookup: lookup.toUpperCase(), member_id })
        : member_id
        ? await client!.rpc("admission", { operation, lookup, member_id })
        : await client!.rpc("event_day", { operation, term: lookup });
      if (error || !data) throw Error(error?.message);
      const next = data as unknown as Team;
      setTeam(next);
      setSerial(next.registration);
      const person = next.members.find((m) => m.id === member_id);
      if (person) {
        setMessage(
          person.name +
            (operation === "attend"
              ? " checked in."
              : " · ID card collection recorded."),
        );
        refresh((n) => n + 1);
      }
    } catch (e) {
      setTeam(null);
      const reason = e instanceof Error ? e.message : "";
      const known: Record<string, string> = {
        "Refresh attendance":
          "The attendance or card record has changed. Reload the team before taking further action.",
        "Invalid pass QR":
          "Invalid QR code. Scan an official BYES pass or enter its registration ID.",
        "Verified payment required":
          "Unable to verify this observer pass. Check the ID and payment status.",
        "Registration ID not found":
          "Registration ID not found. Check the ID or search by name.",
        "Confirmed registration and verified payment required":
          "Admission denied. The registration and payment must both be confirmed.",
        "Check-in permission required":
          "Check-in officer access with MFA is required.",
      };
      setError(
        known[reason] ||
          (member_id
            ? "Action not confirmed. Reconnect and reload the team before handing out a card."
            : "Lookup failed. Check your connection and retry."),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const finish = useRef((token: string) => void run("scan", token));
  return (
    <section className="check-in">
      <h2 tabIndex={-1} ref={desk}>
        Check-in
      </h2>
      <button
        className="primary"
        disabled={busy}
        onClick={() => {
          setScan(!scan);
          setTeam(null);
          setMessage("");
          setError("");
          setSerial("");
        }}
      >
        {scan ? "Stop camera" : "Scan pass QR"}
      </button>
      {scan && <Camera finish={finish.current} />}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run("search", serial.trim());
        }}
      >
        <label>
          Registration ID
          <input
            required
            disabled={busy}
            maxLength={100}
            placeholder="BYES26-0001"
            autoComplete="off"
            value={serial}
            onChange={(e) => {
              setSerial(e.target.value);
              setTeam(null);
              setError("");
              setMessage("");
              setScan(false);
            }}
          />
        </label>
        <button disabled={busy || !serial.trim()}>Look up ID</button>
      </form>
      <p role="status">{busy ? "Checking record…" : message}</p>
      {error && (
        <div role="alert">
          {error}{" "}
          <button
            disabled={busy}
            onClick={() => {
              const q = lastLookup.current;
              if (q) void run(q.op, q.value);
            }}
          >
            Retry lookup
          </button>
        </div>
      )}
      {team && (
        <>
          <h3>
            {team.team} · {team.registration}
          </h3>
          <p>Registration confirmed · Payment verified · {price(team.fee)}</p>
          {team.members.map((m) => (
            <article key={m.id}>
              <div>
                <strong>{m.name}</strong>
                {m.leader && " · Leader"}
                <div>
                  {m.arrived
                    ? "Checked in · " + time(m.arrived) + " PKT"
                    : "Absent"}
                </div>
                {!team.observer && <div>
                  {m.collected
                    ? "ID card collected · " + time(m.collected) + " PKT"
                    : "ID card not collected"}
                </div>}
              </div>
              {!m.arrived ? (
                <button
                  disabled={busy}
                  onClick={() => void run("attend", team.registration, m.id)}
                >
                  Check in {m.name}
                </button>
              ) : (
                !team.observer && !m.collected && (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => {
                      if (
                        window.confirm(
                          "Record ID card collection for " + m.name + "?",
                        )
                      )
                        void run("collect", team.registration, m.id);
                    }}
                  >
                    Record ID collection
                  </button>
                )
              )}
            </article>
          ))}
        </>
      )}
      <EventDayOverview
        revision={revision}
        busy={busy}
        open={(id) => {
          desk.current?.focus();
          void run("search", id);
        }}
      />
    </section>
  );
}
