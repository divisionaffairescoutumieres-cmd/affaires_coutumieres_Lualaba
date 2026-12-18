import { Link, useParams } from "react-router-dom";
import { api, formatDate, useFetch } from "../api.js";
import Async from "../components/Async.jsx";

export default function NewsDetail() {
  const { id } = useParams();
  const item = useFetch(() => api.newsItem(id), [id]);

  return (
    <div className="wrap page prose">
      <p><Link to="/actualites">Toutes les actualités</Link></p>
      <Async state={item}>
        {(n) => (
          <article>
            <time className="meta" dateTime={n.published_at}>{formatDate(n.published_at)}</time>
            <h1>{n.title}</h1>
            {n.body.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
          </article>
        )}
      </Async>
    </div>
  );
}
