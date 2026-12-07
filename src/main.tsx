import { useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "motion/react";
import { Nav, Footer } from "./components/Summit";
import Monument from "./concepts/A";
import {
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

function App() {
  const [reduced, setReduced] = useState(() => {
    try {
      return localStorage.getItem("byes-reduce-motion") === "true";
    } catch {
      return false;
    }
  });
  function changeMotion() {
    setReduced(!reduced);
    try {
      localStorage.setItem("byes-reduce-motion", String(!reduced));
    } catch {
      // The control still works for this page when storage is unavailable.
    }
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
  useLayoutEffect(() => {
    const loader = document.getElementById("byes-loader");
    if (!loader) return;
    loader.setAttribute("aria-hidden", "true");
    if (reduced || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      loader.remove();
      return;
    }
    loader.setAttribute("data-exiting", "");
    const remove = () => loader.remove();
    loader.addEventListener("transitionend", remove, { once: true });
    const fallback = window.setTimeout(remove, 280);
    return () => {
      window.clearTimeout(fallback);
      remove();
    };
  }, [reduced]);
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
