import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { formatDate } from "../api.js";
import KubaPattern from "./KubaPattern.jsx";

export default function PublicationSpotlight({ items }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const current = items[activeIndex % Math.max(items.length, 1)];
  const isVideo = current?.publication_type === "video";

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);

  useEffect(() => {
    setActiveIndex((index) => items.length ? index % items.length : 0);
  }, [items.length]);

  useEffect(() => {
    if (items.length < 2 || paused || reducedMotion || isVideo) return undefined;
    const timer = window.setInterval(() => setActiveIndex((index) => (index + 1) % items.length), 7000);
    return () => window.clearInterval(timer);
  }, [items.length, paused, reducedMotion, isVideo, activeIndex]);

  const label = useMemo(() => current?.publication_type === "video" ? "Reportage vidéo"
    : current?.publication_type === "image" ? "En images" : "Actualité officielle", [current?.publication_type]);

  function move(direction) {
    setActiveIndex((index) => (index + direction + items.length) % items.length);
  }

  if (!current) return <p className="publication-empty">Aucune publication récente pour le moment.</p>;

  const isMedia = current.publication_type === "image" || isVideo;
  const destination = isMedia ? "/mediatheque" : `/actualites/${current.id}`;
  const summary = current.description || current.summary || current.body?.slice(0, 230);

  return (
    <div className="publication-spotlight-wrap" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <article className={`publication-spotlight kind-${current.publication_type}`} aria-roledescription="diapositive" aria-label={`${activeIndex + 1} sur ${items.length}`} key={`${current.publication_type}-${current.id}`}>
        {current.publication_type === "image" && <div className="spotlight-visual">
          <img src={current.url} alt={current.title} decoding="async" fetchPriority="high"
            onError={(event) => event.currentTarget.parentElement.classList.add("is-unavailable")} />
          <span className="spotlight-image-fallback">Image momentanément indisponible</span>
        </div>}
        {isVideo && <div className="spotlight-visual spotlight-video">
          <video src={current.url} controls preload="metadata" playsInline aria-label={current.title}
            onEnded={() => move(1)} />
        </div>}
        {current.publication_type === "text" && <div className="spotlight-visual spotlight-text-visual" aria-hidden="true">
          <KubaPattern className="spotlight-pattern" />
          <span>INFORMER<br />RASSEMBLER<br />SERVIR</span>
          <i />
        </div>}
        <div className="spotlight-copy">
          <p className="spotlight-eyebrow"><span />{label} · Lualaba</p>
          <time dateTime={current.published_at}>{formatDate(current.published_at)}</time>
          <h3>{current.title}</h3>
          {summary && <p className="spotlight-summary">{summary}</p>}
          <Link className="spotlight-cta" to={destination}>{isMedia ? "Découvrir la publication" : "Lire l’actualité"}<span aria-hidden="true">↗</span></Link>
        </div>
      </article>

      {items.length > 1 && <div className="spotlight-controls" aria-label="Commandes des publications">
        <button type="button" onClick={() => move(-1)} aria-label="Publication précédente">←</button>
        <button type="button" onClick={() => setPaused((value) => !value)} aria-label={paused ? "Reprendre le défilement" : "Mettre le défilement en pause"}>
          {paused ? "▶" : "Ⅱ"}
        </button>
        <button type="button" onClick={() => move(1)} aria-label="Publication suivante">→</button>
        <span className="spotlight-count">{String(activeIndex + 1).padStart(2, "0")} <i>/</i> {String(items.length).padStart(2, "0")}</span>
        <div className="spotlight-dots" role="group" aria-label="Choisir une publication">
          {items.map((item, index) => <button type="button" key={`${item.publication_type}-${item.id}`}
            className={index === activeIndex ? "is-active" : ""} aria-label={`Afficher la publication ${index + 1}`}
            aria-current={index === activeIndex ? "true" : undefined} onClick={() => setActiveIndex(index)} />)}
        </div>
      </div>}
    </div>
  );
}
