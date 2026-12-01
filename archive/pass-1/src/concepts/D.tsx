import { Register, Tie, type Actions } from "../components/Summit";
import { summit } from "../event";
import "./D.css";

export default function Desk({ open }: Actions) {
  return (
    <section className="desk poster">
      <div className="wrap desk-stage">
        <article className="letter">
          <header className="letter-heading mono">
            <span>From the founder’s desk</span>
            <span>{summit.year}</span>
          </header>
          <div className="letter-copy">
            <h1>
              Dear future
              <br />
              <em>founder,</em>
            </h1>
            <p>
              Start with something you wish existed. Bring the people who see it
              too.
            </p>
            <Register open={open} />
          </div>
          <footer className="signature">
            <span>BYES</span> <span className="mono">Balochistan</span>
          </footer>
        </article>
        <Tie />
      </div>
    </section>
  );
}
