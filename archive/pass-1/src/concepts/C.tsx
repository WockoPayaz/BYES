import { motion, useReducedMotion } from "motion/react";
import { Register, Tie, type Actions } from "../components/Summit";
import { summit } from "../event";
import "./C.css";

function MarketTrace() {
  const reduce = useReducedMotion();
  const line =
    "M-30 287 32 286 56 267 87 278 122 252 151 264 177 248 214 254 250 232 276 239 299 225 327 235 362 207 396 216 423 192 455 209 483 181 512 190 548 157 582 170 616 138 648 150 673 130 700 141 735 113 766 122 801 94 834 104 869 72 903 85 933 59 963 74 997 39 1034 48";
  return (
    <svg
      className="market-trace"
      viewBox="0 0 1000 340"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <motion.path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        vectorEffect="non-scaling-stroke"
        initial={reduce ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.7 }}
      />
    </svg>
  );
}

export default function Financial({ open }: Actions) {
  return (
    <section className="financial poster">
      <div className="wrap">
        <div className="running-head mono">
          <span>
            <i /> BYES / {summit.year}
          </span>
          <span>Entrepreneurship summit</span>
        </div>
        <div className="financial-stage">
          <div className="finance-grid" aria-hidden="true" />
          <MarketTrace />
          <Tie />
          <div className="financial-copy">
            <h1>
              The ambition
              <br />
              <em>index.</em>
            </h1>
            <Register open={open} />
          </div>
        </div>
      </div>
    </section>
  );
}
