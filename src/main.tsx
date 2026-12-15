import { useEffect, useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "motion/react";
import { inject } from "@vercel/analytics";
import { Nav, Footer } from "./components/Summit";
import Monument from "./concepts/A";
import {
  Collaboration,
  Challenges,
  Programme,
  Resources,
  FAQs,
  People,
  Invitation,
} from "./public/Sections";
import { RegistrationPage, RegistrationStrip, Process } from "./public/Registration";
import "@fontsource-variable/dm-sans";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./styles.css";
import "./public/site.css";
import "./public/campaign.css";

// Initialize Vercel Web Analytics
if (!location.hash.startsWith("#complete=")) inject();

function App() {
  const [preference, setPreference] = useState<boolean | null>(() => {
    try {
      const value = localStorage.getItem("byes-reduce-motion");
      return value === null ? null : value === "true";
    } catch { return null; }
  });
  const [systemReduced, setSystemReduced] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setSystemReduced(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const reduced = preference ?? systemReduced;
  function changeMotion() {
    setPreference(!reduced);
    try { localStorage.setItem("byes-reduce-motion", String(!reduced)); }
    catch { /* The preference still applies until navigation. */ }
  }
  const registration = /^\/registration(?:\/index\.html|\/)?$/.test(
    location.pathname,
  );
  useLayoutEffect(() => {
    const target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
    if (registration) return;
    const key = "byes-opening-position";
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    try {
      const saved = sessionStorage.getItem(key);
      if (!target && navigation?.type === "reload" && saved) scrollTo(0, Number(saved));
      sessionStorage.removeItem(key);
    } catch { /* Storage can be unavailable in embedded browsers. */ }
    function remember() {
      const end = document.querySelector("#about")?.getBoundingClientRect().bottom ?? 0;
      try {
        if (end > 0) sessionStorage.setItem(key, String(scrollY));
        else sessionStorage.removeItem(key);
      } catch { /* Native browser restoration remains available. */ }
    }
    window.addEventListener("pagehide", remember);
    return () => window.removeEventListener("pagehide", remember);
  }, [registration]);
  return (
    <MotionConfig reducedMotion={reduced ? "always" : "never"}>
      <div id="top" className="site" data-reduce-motion={reduced || undefined}>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Nav reduced={reduced} changeMotion={changeMotion} />
        <main id="main">
          {registration ? (
            <RegistrationPage />
          ) : (
            <>
              <Monument key={String(reduced)} reduced={reduced} />
              <Collaboration />
              <Challenges />
              <Process />
              <RegistrationStrip />
              <div className="wrap summit-index">
                <Programme />
                <Resources />
              </div>
              <FAQs />
              <People />
              <Invitation />
            </>
          )}
        </main>
        <Footer />
      </div>
    </MotionConfig>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
