import { Register, Tie, type Actions } from "../components/Summit";
import { summit } from "../event";
import "./B.css";

export default function Editorial({ open }: Actions) {
  return (
    <section className="editorial poster">
      <div className="wrap">
        <div className="running-head mono">
          <span>
            <i /> BYES campaign
          </span>
          <span>Summit / {summit.year}</span>
        </div>
        <div className="editorial-stage">
          <h1 aria-label="Start with a single fold">
            <span>Start with</span>
            <span>a single</span>
            <span>fold.</span>
          </h1>
          <Tie />
          <div className="edition-year" aria-hidden="true">
            ’{String(summit.year).slice(-2)}
          </div>
        </div>
        <div className="editorial-foot">
          <p>{summit.name}</p>
          <Register open={open} />
        </div>
      </div>
    </section>
  );
}
