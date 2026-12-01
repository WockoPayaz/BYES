import { createRoot } from "react-dom/client";
import { lazy, Suspense, useState } from "react";
import { MotionConfig } from "motion/react";
import {
  EventDetails,
  Nav,
  Studio,
  directions,
  type Direction,
  type Panel,
} from "./components/Summit";
import { InfoDialog } from "./components/InfoDialog";
import Monument from "./concepts/A";
import "@fontsource-variable/dm-sans";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./styles.css";
import "./components/dialog.css";

const alternatives = import.meta.env.DEV
  ? {
      "2": lazy(() => import("./concepts/B")),
      "3": lazy(() => import("./concepts/C")),
      "4": lazy(() => import("./concepts/D")),
    }
  : null;
const preview =
  import.meta.env.DEV &&
  ["/", "/design", "/design/"].includes(location.pathname);
const requested = new URLSearchParams(location.search).get("concept");
const direction = (
  preview && requested && Object.hasOwn(directions, requested) ? requested : "1"
) as Direction;
const Hero =
  alternatives && direction !== "1" ? alternatives[direction] : Monument;

function App() {
  const [panel, setPanel] = useState<Panel | null>(null);
  return (
    <MotionConfig reducedMotion="user">
      <div id="top" className="site">
        <a className="skip" href="#main">
          Skip to content
        </a>
        {preview && <Studio current={direction} />}
        <Nav open={setPanel} />
        <main id="main">
          <Suspense fallback={<p className="wrap">Loading poster…</p>}>
            <Hero open={setPanel} />
          </Suspense>
          <EventDetails />
        </main>
        {panel && <InfoDialog panel={panel} close={() => setPanel(null)} />}
      </div>
    </MotionConfig>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
