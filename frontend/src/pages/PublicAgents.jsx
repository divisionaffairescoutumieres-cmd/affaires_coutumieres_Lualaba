import { useEffect, useState } from "react";
import { api, useFetch } from "../api.js";
import Async from "../components/Async.jsx";

export default function PublicAgents() {
  const roster = useFetch(() => api.publicAgents());
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const agents = roster.data ?? [];
  const current = agents.length ? agents[activeIndex % agents.length] : null;

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(preference.matches);
    preference.addEventListener?.("change", update);
    return () => preference.removeEventListener?.("change", update);
  }, []);

  useEffect(() => {
    if (agents.length < 2 || paused || hovered || reducedMotion) return undefined;
    const timer = window.setInterval(() => setActiveIndex((index) => (index + 1) % agents.length), 6000);
    return () => window.clearInterval(timer);
  }, [agents.length, hovered, paused, reducedMotion]);

  function go(step) {
    setActiveIndex((index) => (index + step + agents.length) % agents.length);
  }

  return (
    <main className="public-agents-page">
      <div className="public-agents-topline"><span>République démocratique du Congo</span><i aria-hidden="true" /></div>
      <div className="public-agents-wrap">
        <header className="public-agents-heading">
          <p className="public-agents-kicker">Division provinciale · Lualaba</p>
          <h1>Info sur les agents</h1>
          <p>Les femmes et les hommes engagés au service des communautés de la Province.</p>
        </header>

        <Async state={roster}>
          {(items) => items.length === 0 ? (
            <section className="public-agents-empty">
              <span className="public-agents-empty-mark" aria-hidden="true">◇</span>
              <h2>Les portraits arrivent bientôt</h2>
              <p>Les agents présentés ici apparaîtront après validation de leur fiche par l’administration.</p>
            </section>
          ) : (
            <>
              <section className="public-agent-showcase" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} aria-roledescription="diaporama">
                <div className="public-agent-portrait" key={current.id}>
                  <img src={current.avatar_url} alt={`Portrait de ${current.full_name}`} />
                </div>
                <div className="public-agent-copy" key={`copy-${current.id}`}>
                  <p className="public-agent-label"><span /> Agent de la Division</p>
                  <h2>{current.full_name}</h2>
                  <p className="public-agent-position">{current.position}</p>
                  <div className="public-agent-rule" aria-hidden="true" />
                  {agents.length > 1 && <div className="public-agent-controls" aria-label="Commandes des portraits">
                    <button type="button" onClick={() => go(-1)} aria-label="Agent précédent">‹</button>
                    <button type="button" onClick={() => setPaused((value) => !value)} aria-label={paused ? "Reprendre le défilement" : "Mettre le défilement en pause"}>{paused ? "▶" : "Ⅱ"}</button>
                    <button type="button" onClick={() => go(1)} aria-label="Agent suivant">›</button>
                    <span aria-live="polite">{String(activeIndex + 1).padStart(2, "0")} <i>/</i> {String(agents.length).padStart(2, "0")}</span>
                  </div>}
                </div>
              </section>
              {agents.length > 1 && <nav className="public-agent-dots" aria-label="Choisir un agent">
                {agents.map((agent, index) => <button type="button" key={agent.id} className={index === activeIndex ? "is-active" : ""}
                  aria-label={`Afficher le portrait de ${agent.full_name}`} aria-current={index === activeIndex ? "true" : undefined}
                  onClick={() => setActiveIndex(index)} />)}
              </nav>}
            </>
          )}
        </Async>
      </div>
      <div className="public-agents-bottomline" aria-hidden="true"><span /><span /><span /></div>
    </main>
  );
}
