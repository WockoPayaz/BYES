import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "motion/react";
import { Nav, Footer } from "./components/Summit";
import Monument from "./concepts/A";
import {
  Programme,
  Resources,
  FAQs,
  People,
  Invitation,
} from "./public/Sections";
import { RegistrationPage, RegistrationStrip } from "./public/Registration";
import "@fontsource-variable/dm-sans";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./styles.css";
import "./public/site.css";
import "./public/campaign.css";

function App() {
  const registration = /^\/registration(?:\/index\.html|\/)?$/.test(
    location.pathname,
  );
  useEffect(() => {
    const target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
  }, []);
  return (
    <MotionConfig reducedMotion="user">
      <div id="top" className="site">
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Nav />
        <main id="main">
          {registration ? (
            <RegistrationPage />
          ) : (
            <>
              <Monument />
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
