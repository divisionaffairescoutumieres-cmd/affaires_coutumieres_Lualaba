import { useEffect, useMemo, useRef, useState } from "react";
import { api, formatDate, useFetch } from "../api.js";
import Async from "../components/Async.jsx";

const FILTERS = [
  { id: "all", label: "Tout" },
  { id: "image", label: "Photographies" },
  { id: "video", label: "Vidéos" },
];

export default function MediaGallery() {
  const media = useFetch(() => api.media());
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState(null);
  const [portraitIds, setPortraitIds] = useState(() => new Set());
  const dialog = useRef(null);
  const counts = useMemo(() => ({
    all: media.data?.length ?? 0,
    image: media.data?.filter((item) => item.media_type === "image").length ?? 0,
    video: media.data?.filter((item) => item.media_type === "video").length ?? 0,
  }), [media.data]);
  const items = useMemo(() => (media.data ?? []).filter((item) => filter === "all" || item.media_type === filter), [media.data, filter]);

  useEffect(() => {
    if (selected && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [selected]);

  function closePreview() {
    if (dialog.current?.open) dialog.current.close();
    setSelected(null);
  }

  function rememberOrientation(itemId, width, height, frame) {
    if (!width || !height) return;
    frame?.style.setProperty("--media-ratio", `${width} / ${height}`);
    setPortraitIds((current) => {
      const next = new Set(current);
      if (height > width) next.add(itemId);
      else next.delete(itemId);
      return next;
    });
  }

  return (
    <div className="wrap page media-page">
      <header className="media-page-header">
        <p className="media-eyebrow"><span /> Archives visuelles · Lualaba</p>
        <h1>La Division en images</h1>
        <p className="lead">Photographies et vidéos des activités de la Division auprès des chefferies et des communautés.</p>
        <div className="media-page-rule" aria-hidden="true"><span /></div>
      </header>

      <Async state={media}>
        {(allItems) => allItems.length === 0 ? (
          <div className="media-empty">
            <span className="media-empty-mark" aria-hidden="true">◈</span>
            <h2>La médiathèque se prépare</h2>
            <p>Aucune photo ou vidéo n’est publiée pour le moment. Les prochaines activités de la Division apparaîtront ici.</p>
          </div>
        ) : (
          <>
            <div className="media-toolbar">
              <div className="media-filters" role="group" aria-label="Filtrer les médias">
                {FILTERS.map((item) => (
                  <button key={item.id} type="button" className={filter === item.id ? "is-active" : ""}
                    aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>
                    {item.label}<span>{counts[item.id]}</span>
                  </button>
                ))}
              </div>
              <p>{items.length} élément{items.length === 1 ? "" : "s"} · publications récentes</p>
            </div>

            {items.length === 0 ? (
              <p className="media-no-results">Aucune vidéo dans la médiathèque pour le moment.</p>
            ) : (
              <div className="media-gallery">
                {items.map((item, index) => (
                  <article className={`media-item ${index === 0 && !portraitIds.has(item.id) ? "is-featured" : ""}`} key={item.id}>
                    <div className="media-visual" data-media-id={item.id}>
                      {item.media_type === "video" ? (
                        <video src={item.url} controls preload="metadata" aria-label={item.title}
                          onLoadedMetadata={(event) => rememberOrientation(item.id, event.currentTarget.videoWidth, event.currentTarget.videoHeight, event.currentTarget.parentElement)} />
                      ) : (
                        <>
                          <img src={item.url} alt={item.title} loading={index < 2 ? "eager" : "lazy"} decoding="async"
                            onLoad={(event) => rememberOrientation(item.id, event.currentTarget.naturalWidth, event.currentTarget.naturalHeight, event.currentTarget.parentElement)}
                            onError={(event) => event.currentTarget.parentElement.classList.add("is-unavailable")} />
                          <span className="media-fallback" role="status">Cette photo est momentanément indisponible.</span>
                          <button type="button" className="media-expand" onClick={() => setSelected(item)} aria-label={`Afficher en grand : ${item.title}`}>
                            <span aria-hidden="true">⤢</span> Agrandir
                          </button>
                        </>
                      )}
                    </div>
                    <div className="media-item-copy">
                      <div className="media-item-meta">
                        <span className="media-item-kind"><i />{item.media_type === "video" ? "Vidéo" : "Photographie"}</span>
                        <time dateTime={item.published_at}>{formatDate(item.published_at)}</time>
                      </div>
                      <h2>{item.title}</h2>
                      {item.description && <p>{item.description}</p>}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </Async>

      <dialog className="media-lightbox" ref={dialog} aria-label={selected?.title ?? "Photo agrandie"} onClose={() => setSelected(null)} onCancel={(event) => { event.preventDefault(); closePreview(); }}>
        {selected && <>
          <div className="media-lightbox-top"><p>{selected.title}</p><button type="button" onClick={closePreview} aria-label="Fermer la photo agrandie">Fermer <span aria-hidden="true">×</span></button></div>
          <img src={selected.url} alt={selected.title} />
          {selected.description && <p className="media-lightbox-caption">{selected.description}</p>}
        </>}
      </dialog>
    </div>
  );
}
