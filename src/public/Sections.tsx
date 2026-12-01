import { FileText, Plus } from "lucide-react";
import { Register } from "../components/Summit";
import { dateLabel, summit, teamSize } from "../event";
import { faqs, publication, type CommitteeMember } from "./content";

export function About() {
  return (
    <section id="about" className="about-section">
      <div className="wrap about-spread">
        <div>
          <p className="section-label">About BYES</p>
          <h2>
            Ideas into
            <br />
            <em>action.</em>
          </h2>
        </div>
        <div className="about-story">
          <p>
            The {summit.name} is a gathering for young people who want to
            explore entrepreneurship together.
          </p>
          <p>
            You take part as a team of {teamSize}. Bring an idea you care about
            and people who see it differently. Your leader coordinates the
            application, and everyone joins as a participant.
          </p>
          <a href="#itinerary">Explore the itinerary</a>
        </div>
        <img
          className="about-fold"
          src="/brand/fold-emblem.svg"
          alt=""
          width="48"
          height="123"
          loading="lazy"
        />
      </div>
    </section>
  );
}
export function Programme() {
  return (
    <section id="itinerary" className="wrap programme">
      <div className="chapter-head">
        <div>
          <p className="section-label">Programme</p>
          <h2>Event itinerary</h2>
        </div>
        <span className="mono">{summit.year} edition</span>
      </div>
      {publication.itinerary.length ? (
        publication.itinerary.map((day) => (
          <div key={day.date}>
            <h3>{dateLabel(day.date)}</h3>
            <table>
              <thead>
                <tr>
                  <th>Time ({summit.timeZone})</th>
                  <th>Session</th>
                  <th>Type</th>
                </tr>
              </thead>
              <tbody>
                {day.sessions.map((s) => (
                  <tr key={s.time + s.title}>
                    <td>{s.time}</td>
                    <td>{s.title}</td>
                    <td>{s.kind}</td>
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
            Event days and session times will appear here once the programme is
            confirmed.
          </p>
        </div>
      )}
    </section>
  );
}
export function Resources() {
  return (
    <section id="study" className="study-section">
      <div className="wrap study-spread">
        <div className="study-print" aria-hidden="true">
          <span>BYES</span>
          <div />
          <FileText size={46} strokeWidth={1} />
        </div>
        <div>
          <p className="section-label">Preparation</p>
          <h2>Study resources</h2>
          {publication.resources.length ? (
            <ul>
              {publication.resources.map((r) => (
                <li key={r.href}>
                  <a href={r.href}>{r.title}</a> · {r.category}
                </li>
              ))}
            </ul>
          ) : (
            <>
              <p className="study-lead">The study hub is coming soon.</p>
              <p>
                Approved guides, competition rules and reference PDFs will be
                available here for teams to download.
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
        <p className="section-label">Registration policies</p>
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
            <p>{a}</p>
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
                  <img src={s.logo} alt={s.name} loading="lazy" />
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
            <p>
              Meet the people behind BYES. The committee’s names, roles and
              portraits will be published together here.
            </p>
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
          <p className="section-label">BYES / {summit.year}</p>
          <h2>
            Bring your <em>team.</em>
          </h2>
        </div>
        <Register>View registration guide</Register>
      </div>
    </section>
  );
}
