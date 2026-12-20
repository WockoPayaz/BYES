import { sessionType } from "../academics";
import { useState } from "react";
import { categories, competitions, displayCompetition, downloadPublished, usePublished, type Session } from "../academics";
import { Plus } from "lucide-react";

import { Register } from "../components/Summit";
import { dateLabel, summit } from "../event";
import { faqs, publication, type CommitteeMember } from "./content";

export function AboutIntro({ staticArt }: { staticArt: boolean }) {
  return (
    <section
      id={staticArt ? "about" : undefined}
      aria-label="About BYES"
      className="about-section"
    >
      <div className="wrap about-spread">
        <div>
          <p className="section-label">Quetta / {summit.year}</p>
          <h2>
            <span className="type-mask">
              <span>About </span>
            </span>
            <span className="type-mask">
              <em>BYES</em>
            </span>
          </h2>
        </div>
        <div className="about-story">
          <p>BYES is a student-organized business summit in Quetta, Balochistan.</p>
          <p>Held in collaboration with Digital Balochistan Expo 2026, BYES gives young people a place to practise running a business, from managing an investment portfolio to opening an online store.</p>
          <div className="entry-actions"><a href="#how-to-apply">How to Apply</a></div>
        </div>
        <div className="about-dock">
          {staticArt && (
            <img
              src="/brand/origami-tie.webp"
              alt=""
              width="452"
              height="1400"
              loading="lazy"
            />
          )}
        </div>
        <div className="about-rule" aria-hidden="true" />
      </div>
    </section>
  );
}
export function Collaboration() {
  return <section className="expo-note" aria-labelledby="expo-title">
    <div className="wrap expo-spread">
      <div className="expo-text">
        <p className="section-label">In collaboration with</p>
        <h2 id="expo-title">Digital Balochistan<br /><em>Expo 2026</em></h2>
        <p>The Expo brings provincial departments together to show how technology is changing public services and opening up work in freelancing and e-commerce. At BYES, teams put that entrepreneurial thinking into practice.</p>
        <p>Under Chief Minister Mir Sarfaraz Bugti, the provincial government has made digital skills for young people a focus of the Expo. Those skills can help a new business in Balochistan reach customers well beyond its home district.</p>
        <a href="https://www.digitalbalochistanexpo2026.com/?lang=en">Visit the official Expo website <span aria-hidden="true">↗</span></a>
      </div>
      <figure><img src="/brand/cm-balochistan.webp" alt="Mir Sarfaraz Bugti seated beside the Pakistani flag" width="480" height="589" loading="lazy" decoding="async" />
        <figcaption><strong>Mir Sarfaraz Bugti</strong><span>Chief Minister of Balochistan</span></figcaption>
      </figure>
    </div>
  </section>;
}

function clock(value: string) {
  const hour = Number(value.slice(0, 2));
  return (hour % 12 || 12) + ":" + value.slice(3, 5) + (hour < 12 ? " AM" : " PM");
}

export function Programme() {
  const {rows,error,retry} = usePublished("itinerary_sessions","session_date,start_time,id");
  const days = new Map<string,Session[]>();
  for (const row of rows) {
    const day = days.get(row.session_date) ?? [];
    day.push(row);
    days.set(row.session_date,day);
  }
  return (
    <section id="itinerary" className="programme">
      <div className="chapter-head">
        <div>
          <h2>Event itinerary</h2>
        </div>
        <span className="mono">{summit.eventDates}</span>
      </div>
      {error ? <p role="status">Itinerary unavailable. <button onClick={retry}>Retry</button></p> : days.size ? (
        Array.from(days).map(([day,sessions]) => (
          <div key={day}>
            <h3>{day === "2026-12-22" ? "Day 1 · " : day === "2026-12-23" ? "Day 2 · " : ""}{dateLabel(day)}</h3>
            <table>
              <thead>
                <tr>
                  <th>Time (PKT)</th>
                  <th>Session</th>
                  <th>Type</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s.id}>
                    <td><span>{clock(s.start_time)}</span>{sessionType(s.kind).end && <> – <span>{clock(sessionType(s.kind).end)}</span></>}</td>
                    <td>{displayCompetition(s.title)}</td>
                    <td>{displayCompetition(sessionType(s.kind).kind)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))
      ) : (
        <div className="programme-empty">
          <span className="mono">Schedule forthcoming</span>
          <p>
            Across both days, work together on all three challenges, develop practical business solutions and present your work to compete for recognition. Session times will follow.
          </p>
        </div>
      )}
    </section>
  );
}
export function Resources() {
  const {rows,error,retry} = usePublished("study_resources","competition,title,id");
  const [downloadError,setDownloadError] = useState("");
  return (
    <section id="study" className="study-section">
      <div className="study-spread">
        <div className="study-print" aria-hidden="true">
          <img
            src="/brand/byes-cream.png"
            alt=""
            width="838"
            height="216"
            loading="lazy"
          />
          <span className="folio-year">{summit.year}</span>
        </div>
        <div>
          <h2>Study resources</h2>
          {downloadError && <p role="alert">{downloadError}</p>}
          {error ? <p role="status">Study resources unavailable. <button onClick={retry}>Retry</button></p> : rows.length ? (
            [...competitions, "General"].map(competition => {
              const group = rows.filter(row => displayCompetition(row.competition || "General") === displayCompetition(competition));
              return group.length > 0 && <div key={competition}><h3>{displayCompetition(competition)}</h3><ul>
                {group.map(row => <li key={row.id}>
                  {row.url ? <a href={row.url}>{displayCompetition(row.title)}</a> : <button onClick={async () => {
                    try { setDownloadError(""); await downloadPublished(row); }
                    catch { setDownloadError("PDF download failed. Please try again."); }
                  }}>Download {displayCompetition(row.title)} (PDF)</button>} · {categories[row.category]}
                  {row.description && <p>{displayCompetition(row.description)}</p>}
                </li>)}
              </ul></div>;
            })
          ) : (
            <>
              <p>
                Study guides, competition rules and reference PDFs will appear
                here when approved.
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
export function FAQs() {
  return (
    <section id="faqs" className="wrap faq-spread">
      <div>
        <p className="section-label">Registration FAQs</p>
        <h2>
          Your questions,
          <br />
          <em>answered.</em>
        </h2>
      </div>
      <div className="questions">
        {faqs.map(([q, a]) => (
          <details key={q}>
            <summary>
              {q}
              <Plus size={18} aria-hidden="true" />
            </summary>
            <div className="faq-answer">
              <p>{a}</p>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
function Member({ member }: { member: CommitteeMember }) {
  return (
    <figure className="member">
      <img
        src={member.portrait}
        width="400"
        height="500"
        alt=""
        loading="lazy"
      />
      <figcaption>
        <strong>{member.name}</strong>
        <span>{member.position}</span>
      </figcaption>
    </figure>
  );
}
export function People() {
  return (
    <div className="people">
      <div className="wrap">
        <section id="sponsors" className="sponsors">
          <h2>Sponsors &amp; partners</h2>
          {publication.sponsors.length ? (
            <ul>
              {publication.sponsors.map((s) => (
                <li key={s.name}>
                  {s.logo && <img src={s.logo} alt="" loading="lazy" width="160" height="160" />}
                  <span>{s.name}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p>Sponsor announcements are forthcoming.</p>
          )}
        </section>
        <section id="team" className="team">
          <div>
            <p className="section-label">Our team</p>
            <h2>The organizing committee</h2>
          </div>
          {publication.committee.length ? (
            <div className="portraits">
              {publication.committee.map((m) => (
                <Member key={m.name + m.position} member={m} />
              ))}
            </div>
          ) : (
            <p>Committee names, roles and portraits will be announced here.</p>
          )}
        </section>
      </div>
    </div>
  );
}
export function Invitation() {
  return (
    <section className="invitation">
      <div className="wrap">
        <div>
          <p className="section-label">Team registration / {summit.year}</p>
          <h2>
            <span>Bring your</span> <em>team.</em>
          </h2>
        </div>
        <img
          className="closing-tie"
          src="/brand/origami-tie.webp"
          width="452"
          height="1400"
          alt=""
          loading="lazy"
        />
        <Register>Register Your Team</Register>
      </div>
    </section>
  );
}

const challenges = [
  ["Tradesmania", "The market is yours.",
    "Start with 10,000 virtual credits. Read the news with your team and decide which of six companies to buy, sell or hold. No trading experience needed.",
    "Your score combines the value of your cash and shares at the end of each round, plus 100 points for each correct challenge answer."],
  ["Marketing Madness", "Reimagine the brand.",
    "Run a marketing agency for an existing brand assigned to your team. Study its audience, then rethink its logo, slogan and visual identity. Build an advertising campaign around your marketing strategy.",
    "Pitch your work to professional judges who assess creativity, originality, practicality and presentation."],
  ["CartCraft — The E-Commerce Challenge", "Build it. Brand it. Sell it.",
    "Choose products, develop a business concept and build a digital storefront on a suitable e-commerce platform. Shape your brand through product displays, plan store operations and decide how to reach customers online.",
    "Your store is assessed on creativity, functionality, presentation and execution."],
];

export function Challenges() {
  return (
    <div className="wrap challenges">
      <section aria-labelledby="modules">
        <h2 id="modules">Three challenges. <em>One team.</em></h2>
        <p>Every team competes in all three modules. There’s no need to choose one.</p>
        {challenges.map(([name, tagline, task, result], i) => (
          <article key={name}>
            <div>
              <span className="mono">Module / 0{i + 1}</span>
              <h3>{name}</h3>
              <em>{tagline}</em>
            </div>
            <div>
              <p>{task}</p><p>{result}</p>
              {name === "Tradesmania" && (
                <div className="demo-action">
                  <a href="/tradesmania/">Play the Tradesmania demo <span aria-hidden="true">→</span></a>
                  <small>Solo practice · No sign-in</small>
                </div>
              )}
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
