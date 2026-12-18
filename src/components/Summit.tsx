import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Instagram, Menu, X } from "lucide-react";
import { navLinks } from "../public/content";
import { available, cutoffs, observerUrl, summit } from "../event";

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <a className="brand" href="/" aria-label="BYES homepage">
      <img
        src={`/brand/byes-${light ? "cream" : "ink"}.png`}
        width="838"
        height="216"
        alt="BYES"
      />
    </a>
  );
}
export function InstagramLink({ handle = false }: { handle?: boolean }) {
  return (
    <a
      className="ig-link"
      aria-label={`BYES on Instagram, @${summit.instagram}`}
      href={`https://www.instagram.com/${summit.instagram}/`}
    >
      <Instagram size={18} />
      {handle && "@" + summit.instagram}
    </a>
  );
}
export function useRegistrationOpen() {
  const [beforeDeadline, setBeforeDeadline] = useState(() => Date.now() < cutoffs.close);
  useEffect(() => {
    if (!beforeDeadline) return;
    const timer = setInterval(() => {
      if (Date.now() >= cutoffs.close) setBeforeDeadline(false);
    }, 1000);
    return () => clearInterval(timer);
  }, [beforeDeadline]);
  return available && beforeDeadline;
}
export function Nav({ reduced, changeMotion }: { reduced: boolean; changeMotion: () => void }) {
  const open = useRegistrationOpen();
  const [expanded, setExpanded] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!expanded) return;
    function dismiss(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setExpanded(false);
        toggle.current?.focus();
      }
    }
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, [expanded]);
  const links = navLinks.map(([name, id]) => (
    <a key={id} href={"/#" + id} onClick={() => setExpanded(false)}>
      {name}
    </a>
  ));
  const motionControl = (
    <button className="motion-control" type="button" aria-pressed={reduced} onClick={changeMotion}>
      <span aria-hidden="true" className="motion-indicator" /> Reduce motion
    </button>
  );
  return (
    <header className="nav masthead">
      <div className="wrap nav-inner">
        <Brand />
        <span className="nav-year mono">{summit.year}</span>
        <nav className="desktop-links" aria-label="Main navigation">
          {links}
          <a className="observer-nav" href={observerUrl}>Solo observer</a>
          <InstagramLink />
          {motionControl}
        </nav>
        <a href="/registration/" className="nav-cta">
          {open ? "Register" : "Guide"} <ArrowUpRight size={16} />
        </a>
        <button
          className="menu-toggle"
          ref={toggle}
          aria-expanded={expanded}
          aria-controls="mobile-nav"
          aria-label={expanded ? "Close menu" : "Open menu"}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <X /> : <Menu />}
        </button>
      </div>
      <nav
        id="mobile-nav"
        aria-label="Mobile navigation"
        hidden={!expanded}
        className="mobile-nav wrap"
      >
        {links}
        <a href={observerUrl}>Solo observer</a>
        <InstagramLink handle />
        {motionControl}
      </nav>
    </header>
  );
}
export function Register({
  children = "Register for BYES",
}: {
  children?: string;
}) {
  return (
    <a className="cta" href="/registration/">
      {useRegistrationOpen() ? children : "Registration guide"}
      <ArrowUpRight size={19} />
    </a>
  );
}
export function Tie() {
  return (
    <img
      className="hero-tie"
      src="/brand/origami-tie.webp"
      width="452"
      height="1400"
      alt="Sculptural red origami necktie"
      fetchPriority="high"
      decoding="async"
    />
  );
}
export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="footer-top">
          <Brand light />
          <span>
            {summit.name} {summit.year}
          </span>
          <InstagramLink handle />
        </div>
        <div className="footer-bottom">
          <span>© {summit.year} BYES</span>
          <nav aria-label="Footer navigation">
            {navLinks.map(([name, id]) => (
              <a key={id} href={"/#" + id}>
                {name}
              </a>
            ))}
            <a href="/registration/">Registration</a>
            <a href={observerUrl}>Solo observer</a>
            <a href="/tradesmania/">Tradesmania demo</a>
            <a href="/privacy/">Privacy</a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
