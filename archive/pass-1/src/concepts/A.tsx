import { Register, Tie, type Actions } from "../components/Summit";
import { summit } from "../event";

export default function Monument({ open }: Actions) {
  return (
    <section className="monument poster" aria-labelledby="monument-title">
      <div className="wrap">
        <div className="running-head mono">
          <span>
            <i /> Summit edition / {summit.year}
          </span>
          <span>Balochistan, Pakistan</span>
        </div>
        <div className="monument-stage">
          <div className="monogram" aria-hidden="true">
            <span>BY</span>
            <span>ES</span>
          </div>
          <div className="monument-axis" aria-hidden="true" />
          <Tie />
        </div>
        <div className="monument-foot">
          <h1 id="monument-title">
            Ambition takes <em>shape.</em>
          </h1>
          <Register open={open} />
        </div>
      </div>
    </section>
  );
}
