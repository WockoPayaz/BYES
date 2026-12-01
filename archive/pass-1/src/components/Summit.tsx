import { useState } from "react";
import { ArrowUpRight, Instagram, Layers2, Menu, X } from "lucide-react";
import { dateLabel, price, summit, teamSize, titleLines } from "../event";

export type Panel = "registration" | "faqs";
export type Actions = { open: (panel: Panel) => void };
export const directions = {
  "1": "Monument Tie",
  "2": "Poster Editorial",
  "3": "Financial Identity",
  "4": "Founder’s Desk",
} as const;
export type Direction = keyof typeof directions;

export function Studio({ current }: { current: Direction }) {
  return (
    <aside className="studio" aria-label="Development preview">
      <div className="wrap flex items-center justify-between gap-3">
        <label htmlFor="direction">
          <Layers2 size={15} /> Design studio
        </label>
        <div className="studio-controls">
          <span>Development preview</span>
          <select
            id="direction"
            value={current}
            onChange={(ev) =>
              location.assign("/design?concept=" + ev.target.value)
            }
          >
            {Object.entries(directions).map(([id, name]) => (
              <option key={id} value={id}>
                {id.padStart(2, "0")} / {name}
              </option>
            ))}
          </select>
        </div>
      </div>
    </aside>
  );
}

export function Nav({ open }: Actions) {
  const [expanded, setExpanded] = useState(false);
  const links = (
    <>
      <a href="#about" onClick={() => setExpanded(false)}>
        About BYES
      </a>
      <button
        onClick={() => {
          setExpanded(false);
          open("faqs");
        }}
      >
        FAQs
      </button>
      <a href={`https://www.instagram.com/${summit.instagram}/`}>
        <Instagram size={15} />@{summit.instagram}
      </a>
    </>
  );
  return (
    <header className="nav">
      <div className="wrap nav-inner">
        <a className="brand" href="#top" aria-label="BYES homepage">
          <img src="/brand/byes-ink.png" alt="BYES" width="838" height="216" />
        </a>
        <div className="brand-name">
          {titleLines[0]}
          <br />
          {titleLines[1]}
        </div>
        <nav className="desktop-links" aria-label="Main navigation">
          {links}
        </nav>
        <button
          className="menu-toggle"
          aria-label={expanded ? "Close menu" : "Open menu"}
          aria-expanded={expanded}
          aria-controls="mobile-nav"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <X /> : <Menu />}
        </button>
      </div>
      {expanded && (
        <nav
          id="mobile-nav"
          className="mobile-nav wrap"
          aria-label="Mobile navigation"
        >
          {links}
        </nav>
      )}
    </header>
  );
}

export function Register({ open }: Actions) {
  return (
    <button className="cta" onClick={() => open("registration")}>
      Registration preview <ArrowUpRight size={18} />
    </button>
  );
}

export function Tie() {
  return (
    <img
      className="hero-tie"
      src="/brand/origami-tie.webp"
      width="452"
      height="1400"
      alt="Sculptural red origami necktie"
      fetchPriority="high"
      decoding="async"
    />
  );
}

export function EventDetails() {
  const details = [
    ["Team entry", teamSize + " participants", "Including the team leader"],
    ["Eligibility", summit.maxAge + " and under", ""],
    [
      "Early bird",
      price(summit.fees.early),
      "Per person through " + dateLabel(summit.deadlines.early, false),
    ],
    [
      "Regular fee",
      price(summit.fees.regular),
      "Per person · closes " + dateLabel(summit.deadlines.close, false),
    ],
  ];
  return (
    <section
      id="about"
      aria-labelledby="details-title"
      className="event-details"
    >
      <div className="wrap">
        <div className="details-heading">
          <h2 id="details-title">Summit details</h2>
          <span className="mono">
            {summit.shortName} / {summit.year}
          </span>
        </div>
        <dl>
          {details.map(([term, value, note]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>
                {value}
                {note && <small>{note}</small>}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
