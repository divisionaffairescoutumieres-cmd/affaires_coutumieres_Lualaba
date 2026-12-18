import { useMemo } from "react";
import { Link } from "react-router-dom";
import { api, formatDate, useFetch } from "../api.js";

export function usePublicationItems(displayLimit = 3, newsLimit = 100) {
  const news = useFetch(() => api.news(newsLimit), [newsLimit]);
  const media = useFetch(() => api.media());
  const items = useMemo(() => [
    ...(news.data ?? []).map((item) => ({ ...item, publication_type: "text" })),
    ...(media.data ?? []).map((item) => ({ ...item, publication_type: item.media_type === "video" ? "video" : "image" })),
  ].sort((a, b) => {
    const dateDifference = Date.parse(b.published_at) - Date.parse(a.published_at);
    return Number.isNaN(dateDifference) || dateDifference === 0 ? Number(b.id) - Number(a.id) : dateDifference;
  }).slice(0, displayLimit), [news.data, media.data, displayLimit]);

  const state = useMemo(() => ({
    loading: news.loading || media.loading,
    error: news.error && media.error ? news.error : null,
    data: items,
    retry: () => { news.retry(); media.retry(); },
  }), [news, media, items]);

  return { items, media, state };
}

export default function PublicationFeed({ items }) {
  if (!items.length) {
    return <p className="publication-empty">Aucune publication récente pour le moment.</p>;
  }

  return (
    <div className="publication-grid">
      {items.map((item) => {
        const type = item.publication_type;
        const isMedia = type === "image" || type === "video";
        const destination = isMedia ? "/mediatheque" : `/actualites/${item.id}`;
        const summary = item.description || item.summary || item.body?.slice(0, 190);
        return (
          <article className={`publication-card ${isMedia ? "has-media" : "is-text"}`} key={`${type}-${item.id}`}>
            {type === "image" && (
              <Link className="publication-visual" to={destination} aria-label={`Voir ${item.title} dans la médiathèque`}>
                <img src={item.url} alt={item.title} loading="lazy" decoding="async"
                  onError={(event) => event.currentTarget.closest(".publication-visual")?.classList.add("is-unavailable")} />
                <span className="publication-image-fallback">Photo indisponible</span>
              </Link>
            )}
            {type === "video" && (
              <div className="publication-visual publication-video">
                <video src={item.url} controls preload="metadata" playsInline aria-label={item.title} />
              </div>
            )}
            <div className="publication-copy">
              <div className="publication-meta">
                <span className={`publication-type type-${type}`}>{type === "text" ? "Actualité" : type === "video" ? "Vidéo" : "Photographie"}</span>
                <time dateTime={item.published_at}>{formatDate(item.published_at)}</time>
              </div>
              <h3><Link to={destination}>{item.title}</Link></h3>
              {summary && <p>{summary}</p>}
              <Link className="publication-link" to={destination}>{isMedia ? "Voir dans la médiathèque" : "Lire l’actualité"}<span aria-hidden="true">↗</span></Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}
