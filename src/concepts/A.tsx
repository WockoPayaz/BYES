import { useRef } from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { Register, Tie } from "../components/Summit";
import { summit } from "../event";

export default function Monument() {
  const track = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: track,
    offset: ["start start", "end start"],
  });
  const left = useTransform(scrollYProgress, [0, 0.48], ["0%", "-18%"]);
  const right = useTransform(scrollYProgress, [0, 0.48], ["0%", "18%"]);
  const fade = useTransform(scrollYProgress, [0, 0.5], [1, 0.32]);
  const drift = useTransform(scrollYProgress, [0, 0.65], [0, 34]);
  const draw = useTransform(scrollYProgress, [0, 0.4], [0.38, 1]);
  return (
    <section
      className="hero-track"
      ref={track}
      aria-labelledby="monument-title"
    >
      <div className="monument poster">
        <svg
          className="hero-geometry"
          aria-hidden="true"
          viewBox="0 0 1440 800"
          preserveAspectRatio="none"
        >
          <motion.g
            stroke="#947e65"
            opacity=".19"
            style={reduce ? undefined : { x: drift }}
          >
            {Array.from({ length: 16 }, (_, i) => (
              <path
                key={i}
                d={`M ${i * 120 - 240} 850 l 240 -950`}
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </motion.g>
          <motion.path
            className="market-ink"
            d="M-50 690 96 615 167 634 268 542 365 561 449 476 552 504 663 427 762 451 839 373 951 397 1061 294 1143 318 1241 229 1328 250 1490 118"
            fill="none"
            stroke="#986a45"
            strokeWidth="1.5"
            style={reduce ? undefined : { pathLength: draw }}
          />
        </svg>
        <div className="wrap hero-layout">
          <div className="running-head mono">
            <span>
              <i /> Balochistan, Pakistan
            </span>
            <span>Summit / {summit.year}</span>
          </div>
          <div className="monument-stage">
            <motion.div
              className="monogram"
              aria-hidden="true"
              style={reduce ? undefined : { opacity: fade }}
            >
              <motion.span style={reduce ? undefined : { x: left }}>
                BY
              </motion.span>
              <motion.span style={reduce ? undefined : { x: right }}>
                ES
              </motion.span>
            </motion.div>
            <Tie />
          </div>
          <div className="monument-foot">
            <div>
              <p className="hero-name">{summit.name}</p>
              <h1 id="monument-title">
                Ambition takes <em>shape.</em>
              </h1>
            </div>
            <Register>Explore registration</Register>
          </div>
        </div>
      </div>
    </section>
  );
}
