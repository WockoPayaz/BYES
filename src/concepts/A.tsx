import { useLayoutEffect, useRef } from "react";
import { Register, Tie } from "../components/Summit";
import { About } from "../public/Sections";
import { summit } from "../event";
const quotation =
  "M-30 605 48 575 97 581 149 540 189 550 229 527 284 544 336 489 389 504 441 462 492 475 538 431 569 446 616 390 672 414 716 358 761 381 810 337 857 349 913 292 945 312 989 274 1032 289 1079 243 1124 260 1173 207 1208 216 1255 168 1302 184 1362 128 1408 145 1470 92";
export default function Monument({ reduced }: { reduced: boolean }) {
  const scene = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (reduced) return;
    const track = scene.current!;
    const stage = track.querySelector<HTMLElement>(".poster-stage")!;
    const origin = track.querySelector<HTMLElement>(".tie-origin")!;
    const dock = track.querySelector<HTMLElement>(".about-dock")!;
    // Offset coordinates belong to the stage's layout, independent of animated transforms.
    function center(el: HTMLElement) {
      let x = el.offsetWidth / 2,
        y = el.offsetHeight / 2;
      for (
        let item: HTMLElement | null = el;
        item && item !== stage;
        item = item.offsetParent as HTMLElement | null
      ) {
        x += item.offsetLeft;
        y += item.offsetTop;
      }
      return { x, y };
    }
    const native =
      CSS.supports("animation-timeline: view()") &&
      CSS.supports("animation-range: contain");
    let distance = 1,
      start = 0;
    function sync() {
      const progress = Math.max(0, Math.min(1, (scrollY - start) / distance));
      stage.style.setProperty("--elapsed", -progress + "s");
    }
    function layout() {
      const end = center(dock);
      stage.style.setProperty("--dx", end.x - stage.clientWidth / 2 + "px");
      stage.style.setProperty("--dy", end.y - stage.clientHeight / 2 + "px");
      stage.style.setProperty(
        "--scale",
        String(dock.offsetWidth / origin.offsetWidth),
      );
      if (!native) {
        distance = track.offsetHeight - stage.offsetHeight;
        start =
          track.getBoundingClientRect().top +
          scrollY -
          parseFloat(getComputedStyle(stage).top);
        sync();
      }
    }
    layout();
    const observer = new ResizeObserver(layout);
    for (const box of [stage, origin, dock, dock.parentElement!])
      observer.observe(box);
    if (!native) window.addEventListener("scroll", sync, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", sync);
    };
  }, [reduced]);
  return (
    <div
      ref={scene}
      className="opening-sequence"
      data-scene={!reduced || undefined}
    >
      {!reduced && <div className="about-anchor" id="about" />}
      <div className="poster-stage">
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
              <g stroke="#9d8261" opacity=".24">
                {Array.from({ length: 12 }, (_, i) => (
                  <path
                    key={i}
                    d={`M${i * 155 - 245} 770l325-810 m-336 810 325-810`}
                    strokeWidth=".75"
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              </g>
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
                <path
                  d={quotation}
                  fill="none"
                  stroke="#a16f49"
                  strokeWidth="1.55"
                  vectorEffect="non-scaling-stroke"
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
                <div className="monogram" aria-hidden="true">
                  <span>BY</span>
                  <span>ES</span>
                </div>
                {reduced && <Tie />}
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
        <About staticArt={reduced} />
        {!reduced && (
          <div className="tie-origin">
            <Tie />
          </div>
        )}
      </div>
    </div>
  );
}
