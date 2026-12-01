import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { dateLabel, price, summit as e, teamSize } from "../event";
import type { Panel } from "./Summit";
export function InfoDialog({
  panel,
  close,
}: {
  panel: Panel;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const trigger = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (
        trigger instanceof HTMLElement &&
        trigger !== document.body &&
        trigger.isConnected
      )
        trigger.focus();
      else document.querySelector<HTMLButtonElement>(".menu-toggle")?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={close}
      onClick={(ev) => {
        if (ev.target === ref.current) close();
      }}
    >
      <article>
        <div className="flex justify-between items-center">
          <span className="mono">BYES / {e.year}</span>
          <button className="close" aria-label="Close dialog" onClick={close}>
            <X />
          </button>
        </div>
        <h2 id="dialog-title">
          {panel === "faqs" ? "Your questions" : "Registration preview"}
        </h2>
        {panel === "faqs" ? (
          <div className="questions">
            {[
              [
                "Who can take part?",
                `Participants must be aged ${e.maxAge} or younger.`,
              ],
              [
                "How many people can join a team?",
                `Each team has ${teamSize} participants, including the team leader.`,
              ],
              [
                "What does registration cost?",
                `The early bird fee is ${price(e.fees.early)} per participant through ${dateLabel(e.deadlines.early)}. The regular fee is ${price(e.fees.regular)} per participant.`,
              ],
            ].map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        ) : (
          <>
            <p>
              This development preview displays the team rules and fees.
              Registration submissions are disabled.
            </p>
            <dl className="register-details">
              {[
                ["Team", teamSize + " participants, including the leader"],
                ["Maximum age", e.maxAge + " years inclusive"],
                ["Early bird fee", price(e.fees.early) + " per participant"],
                ["Early bird ends", dateLabel(e.deadlines.early)],
                ["Regular fee", price(e.fees.regular) + " per participant"],
                ["Registration closes", dateLabel(e.deadlines.close)],
              ].map(([a, b]) => (
                <div key={a}>
                  <dt>{a}</dt>
                  <dd>{b}</dd>
                </div>
              ))}
            </dl>
            <p className="mono">Dates follow {e.timeZone}.</p>
          </>
        )}
      </article>
    </dialog>
  );
}
