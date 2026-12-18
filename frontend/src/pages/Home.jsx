import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, useFetch } from "../api.js";
import Async from "../components/Async.jsx";
import KubaPattern from "../components/KubaPattern.jsx";
import { usePublicationItems } from "../components/PublicationFeed.jsx";
import PublicationSpotlight from "../components/PublicationSpotlight.jsx";

export default function Home() {
  const division = useFetch(() => api.division());
  const { media, state: publicationState } = usePublicationItems(3, 100);
  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [portraitSlides, setPortraitSlides] = useState({});
  const slides = useMemo(() => (media.data ?? []).filter((item) => item.media_type === "image" && item.url), [media.data]);
  const currentSlide = slides.length ? slides[activeSlide % slides.length] : null;

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReducedMotion(query.matches);
    query.addEventListener?.("change", updatePreference);
    return () => query.removeEventListener?.("change", updatePreference);
  }, []);

  useEffect(() => {
    if (slides.length < 2 || paused || hovered || reducedMotion) return undefined;
    const timer = window.setInterval(() => setActiveSlide((index) => (index + 1) % slides.length), 6500);
    return () => window.clearInterval(timer);
  }, [slides.length, paused, hovered, reducedMotion]);

  useEffect(() => {
    if (slides.length) setActiveSlide((index) => index % slides.length);
  }, [slides.length]);

  function moveSlide(direction) {
    setActiveSlide((index) => (index + direction + slides.length) % slides.length);
  }

  return (
    <>
      <section className={`hero ${slides.length ? "has-slides" : ""}`} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
        {slides.length > 0 && <div className="hero-slideshow" aria-hidden="true">
          {slides.map((item, index) => (
            <div className={`hero-slide ${index === activeSlide ? "is-active" : ""} ${portraitSlides[item.id] ? "is-portrait" : ""}`} key={item.id}>
              <img src={item.url} alt="" loading={index === activeSlide ? "eager" : "lazy"} decoding="async"
                onLoad={(event) => {
                  const image = event.currentTarget;
                  const isPortrait = image.naturalHeight > image.naturalWidth;
                  setPortraitSlides((current) => ({ ...current, [item.id]: isPortrait }));
                }} />
            </div>
          ))}
        </div>}
        {slides.length > 0 && <div className="hero-shade" aria-hidden="true" />}
        <KubaPattern className="hero-pattern" />
        <div className="wrap hero-inner">
          <p className="hero-kicker"><span /> Province du Lualaba · République démocratique du Congo</p>
          <h1>Affaires coutumières : au service des communautés du Lualaba</h1>
          <p className="lead">
            La Division provinciale des Affaires coutumières exerce ses missions sous la tutelle du Ministère
            de l’Intérieur, Sécurité, Décentralisation et Affaires coutumières. Elle accompagne les autorités
            provinciales et les entités coutumières dans l’application des textes et la préservation de la cohésion.
          </p>
          <div className="hero-actions">
            <Link className="btn" to="/bureaux">Découvrir nos bureaux</Link>
            <Link className="btn btn-ghost" to="/contact">Nous écrire</Link>
          </div>
        </div>
        {currentSlide && <aside className="hero-media-panel" aria-label="Médiathèque à la une" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
          <Link to="/mediatheque" className="hero-media-caption">
            <span className="hero-media-label"><i /> À la une · Médiathèque</span>
            <strong>{currentSlide.title}</strong>
            <span className="hero-media-link">Explorer les photos <span aria-hidden="true">↗</span></span>
          </Link>
          {slides.length > 1 && <div className="hero-slider-controls" aria-label="Commandes du diaporama">
            <button type="button" aria-label="Photo précédente" onClick={() => moveSlide(-1)}>‹</button>
            <button type="button" aria-label={paused ? "Reprendre le diaporama" : "Mettre le diaporama en pause"} onClick={() => setPaused((value) => !value)}>{paused ? "▶" : "Ⅱ"}</button>
            <button type="button" aria-label="Photo suivante" onClick={() => moveSlide(1)}>›</button>
          </div>}
        </aside>}
      </section>

      <section className="section section-tint">
        <div className="wrap">
          <h2>Actualités récentes</h2>
          <Async state={publicationState}>{(items) => <PublicationSpotlight items={items} />}</Async>
          <p><Link to="/actualites">Toutes les actualités</Link></p>
        </div>
      </section>

      <Async state={division}>
        {(d) => (
          <>
            <section className="section wrap">
              <h2>Ce que fait la Division</h2>
              <ul className="mission-grid">
                {d.mission.map((m) => (
                  <li key={m.titre} className="ruled-row">
                    <h3>{m.titre}</h3>
                    <p>{m.texte}</p>
                  </li>
                ))}
              </ul>
            </section>

            <section className="section section-tint">
              <div className="wrap">
                <h2>Trois niveaux, une même mission</h2>
                <p className="section-intro">
                  De la Province jusqu'à la chefferie, chaque niveau reprend les mêmes domaines : affaires
                  coutumières, monographies des entités et statut des chefs.
                </p>
                <ol className="levels">
                  {d.niveaux.map((n) => (
                    <li key={n.id}>
                      <h3>{n.nom}</h3>
                      <p className="levels-count">{n.effectif} agents</p>
                      <p>{n.description}</p>
                    </li>
                  ))}
                </ol>
                <p><Link to="/qui-sommes-nous">Voir l'organisation en détail</Link></p>
              </div>
            </section>

            <section className="section wrap">
              <h2>Nos bureaux</h2>
              <ul className="office-grid">
                {d.services.map((s) => (
                  <li key={s.slug} className="ruled-row ruled-link">
                    <div>
                      <h3><Link to={`/bureaux/${s.slug}`}>{s.nom}</Link></h3>
                      <p>{s.resume}</p>
                    </div>
                    <span className="meta">{s.effectif} agents</span>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </Async>

    </>
  );
}
