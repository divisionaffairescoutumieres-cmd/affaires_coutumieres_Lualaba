import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { LogoMark } from "./KubaPattern.jsx";
import InstallApp from "./InstallApp.jsx";
import PushNotifications from "./PushNotifications.jsx";

const NAV = [
  { to: "/", label: "Accueil", end: true },
  { to: "/qui-sommes-nous", label: "Qui sommes-nous" },
  { to: "/bureaux", label: "Nos bureaux" },
  { to: "/documentation", label: "Documentation" },
  { to: "/mediatheque", label: "Médiathèque" },
  { to: "/info-agents", label: "Info sur les agents" },
  { to: "/actualites", label: "Actualités" },
  { to: "/contact", label: "Contact" },
];

const PAGE_TITLES = {
  "/": "Accueil",
  "/qui-sommes-nous": "Qui sommes-nous",
  "/bureaux": "Nos bureaux",
  "/documentation": "Documentation",
  "/mediatheque": "Médiathèque",
  "/info-agents": "Info sur les agents",
  "/actualites": "Actualités",
  "/contact": "Contact",
};

export default function Layout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
    const page = PAGE_TITLES[pathname] ?? (pathname.startsWith("/bureaux/") ? "Nos bureaux" : pathname.startsWith("/actualites/") ? "Actualité" : "Page introuvable");
    document.title = `${page} · Division Provinciale des Affaires Coutumières du Lualaba`;
  }, [pathname]);

  return (
    <>
      <a className="skip-link" href="#contenu">Aller au contenu</a>
      <header className="site-header">
        <div className="government-bar">
          <div className="wrap government-bar-inner">
            <span>République démocratique du Congo</span>
            <span className="government-ministry">Ministère de l’Intérieur, Sécurité, Décentralisation et Affaires coutumières</span>
          </div>
        </div>
        <div className="wrap header-inner">
          <Link to="/" className="brand" aria-label="Division provinciale des Affaires coutumières du Lualaba, accueil">
            <LogoMark />
            <span className="brand-text">
              <span className="brand-country">Province du Lualaba</span>
              <span className="brand-name">Division provinciale des Affaires coutumières</span>
            </span>
          </Link>
          <button
            type="button"
            className="menu-toggle"
            aria-expanded={open}
            aria-controls="menu-principal"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? "Fermer le menu" : "Menu"}
          </button>
          <nav id="menu-principal" className={`nav ${open ? "is-open" : ""}`} aria-label="Navigation principale">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end}>
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main id="contenu">
        <Outlet />
      </main>

      <PushNotifications />
      <InstallApp />

      <footer className="site-footer">
        <div className="wrap">
          <p className="footer-name">Division provinciale des Affaires coutumières</p>
          <p>Province du Lualaba · République démocratique du Congo</p>
          <nav className="footer-links" aria-label="Liens de pied de page">
            <Link to="/qui-sommes-nous">Qui sommes-nous</Link>
            <Link to="/bureaux">Nos bureaux</Link>
            <Link to="/info-agents">Info sur les agents</Link>
            <Link to="/actualites">Actualités</Link>
            <Link to="/mediatheque">Médiathèque</Link>
            <Link to="/documentation">Documentation</Link>
            <Link to="/contact">Contact</Link>
            <Link to="/admin">Espace du personnel</Link>
          </nav>
          <small>© {new Date().getFullYear()} · Division provinciale des Affaires coutumières du Lualaba</small>
        </div>
      </footer>
    </>
  );
}
