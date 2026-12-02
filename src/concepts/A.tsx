import { useLayoutEffect, useRef, useState } from "react";
import { motion, useMotionValue, useScroll, useTransform } from "motion/react";
import { Register, Tie } from "../components/Summit";
import { About } from "../public/Sections";
import { summit } from "../event";

const quotation =
  "M-30 605 48 575 97 581 149 540 189 550 229 527 284 544 336 489 389 504 441 462 492 475 538 431 569 446 616 390 672 414 716 358 761 381 810 337 857 349 913 292 945 312 989 274 1032 289 1079 243 1124 260 1173 207 1208 216 1255 168 1302 184 1362 128 1408 145 1470 92";
const initial = {
  x: 0,
  y: 0,
  width: 0,
  dx: 0,
  dy: 0,
  scale: 1,
  start: 0,
  distance: 1,
};
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (t: number) => t * t * (3 - 2 * t);

export default function Monument({ reduced }: { reduced: boolean }) {
  const sequence = useRef<HTMLDivElement>(null);
  const [flying, setFlying] = useState(false);
  const geometry = useMotionValue(initial);
  const { scrollY } = useScroll();
  const progress = useTransform(() =>
    clamp((scrollY.get() - geometry.get().start) / geometry.get().distance),
  );
  const travel = useTransform(() =>
    smooth(clamp((progress.get() - 0.28) / 0.72)),
  );
  const x = useTransform(
    () => geometry.get().x + travel.get() * geometry.get().dx,
  );
  const y = useTransform(() => {
    const { y, dy, distance } = geometry.get();
    const p = progress.get();
    // Follow the viewport during the hold, then match the moving paper at landing.
    const t = clamp((p - 0.28) / 0.72);
    return y + distance * p + (dy - distance) * travel.get()
      + distance * 0.72 * t * t * (1 - t);
  });
  const scale = useTransform(
    () => 1 + travel.get() * (geometry.get().scale - 1),
  );
  const width = useTransform(() => geometry.get().width);
  const left = useTransform(progress, [0, 0.53], ["0%", "-56%"]);
  const right = useTransform(progress, [0, 0.53], ["0%", "56%"]);
  const letterScale = useTransform(progress, [0, 0.53], [1, 1.075]);
  const opacity = useTransform(progress, [0.26, 0.68], [1, 0.38]);
  const draw = useTransform(progress, [0, 0.50], [0.24, 1]);
  const drift = useTransform(progress, [0, 0.8], [0, 42]);
  const headlineY = useTransform(progress, [0.35, 0.75], ["98%", "0%"]);
  const rule = useTransform(progress, [0.45, 0.90], [0.12, 1]);

  useLayoutEffect(() => {
    if (reduced) return;
    const root = sequence.current!;
    const origin = root.querySelector<HTMLElement>(".monument .hero-tie")!;
    const dock = root.querySelector<HTMLElement>(".about-dock")!;
    const poster = root.querySelector<HTMLElement>(".monument")!;
    const about = root.querySelector<HTMLElement>("#about")!;
    function measure() {
      const base = root.getBoundingClientRect();
      const a = origin.getBoundingClientRect(),
        b = dock.getBoundingClientRect();
      if (!a.width || !b.width) return;
      geometry.set({
        x: a.left - base.left,
        y: a.top - poster.getBoundingClientRect().top,
        width: a.width,
        dx: b.left - a.left,
        dy: b.top - base.top - (a.top - poster.getBoundingClientRect().top),
        scale: b.width / a.width,
        start: Math.max(
          0,
          base.top +
            window.scrollY -
            document.querySelector("header.masthead")!.getBoundingClientRect()
              .height,
        ),
        distance: Math.max(1, about.getBoundingClientRect().top - base.top),
      });
      setFlying(true);
    }
    measure();
    const observer = new ResizeObserver(measure);
    for (const item of [root, origin, dock, poster, about]) observer.observe(item);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [geometry, reduced]);

  return (
    <div
      className="opening-sequence"
      ref={sequence}
      data-scene={!reduced || undefined}
      data-flight={flying || undefined}
    >
      <section className="hero-track" aria-labelledby="monument-title">
        <div className="monument poster">
          <svg
            className="hero-geometry"
            viewBox="0 0 1440 760"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <pattern
                id="market-hatch"
                width="7"
                height="7"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(23)"
              >
                <path
                  d="M0 0V7"
                  stroke="#937553"
                  opacity=".22"
                  strokeWidth="1.2"
                />
              </pattern>
            </defs>
            <motion.g
              stroke="#9d8261"
              opacity=".24"
              style={flying ? { x: drift } : undefined}
            >
              {Array.from({ length: 12 }, (_, i) => (
                <path
                  key={i}
                  d={`M${i * 155 - 245} 770l325-810 m-336 810 325-810`}
                  strokeWidth=".75"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </motion.g>
            <g className="chart-ribbon">
              <path d={quotation + " V760 H-30Z"} fill="url(#market-hatch)" />
              <path
                d={quotation}
                fill="none"
                stroke="#957254"
                opacity=".27"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
              <motion.path
                d={quotation}
                fill="none"
                stroke="#a16f49"
                strokeWidth="1.55"
                vectorEffect="non-scaling-stroke"
                style={flying ? { pathLength: draw } : undefined}
              />
            </g>
          </svg>
          <div className="wrap hero-layout">
            <div className="running-head">
              <p className="hero-name">{summit.name}</p>
              <div className="edition-line mono">
                <span>Balochistan, Pakistan</span>
                <span>{summit.year}</span>
              </div>
            </div>
            <div className="monument-stage">
              <motion.div
                className="monogram"
                aria-hidden="true"
                style={flying ? { opacity, scale: letterScale } : undefined}
              >
                <motion.span style={flying ? { x: left } : undefined}>
                  BY
                </motion.span>
                <motion.span style={flying ? { x: right } : undefined}>
                  ES
                </motion.span>
              </motion.div>
              <Tie />
            </div>
            <div className="monument-foot">
              <h1 id="monument-title">
                Ambition takes <em>shape.</em>
              </h1>
              <Register>Explore registration</Register>
            </div>
          </div>
        </div>
      </section>
      <About
        headingY={flying ? headlineY : undefined}
        rule={flying ? rule : undefined}
      />
      {flying && (
        <motion.img
          className="travelling-tie"
          src="/brand/origami-tie.webp"
          alt="Sculptural red origami necktie"
          width="452"
          height="1400"
          style={{ x, y, width, scale }}
        />
      )}
    </div>
  );
}
