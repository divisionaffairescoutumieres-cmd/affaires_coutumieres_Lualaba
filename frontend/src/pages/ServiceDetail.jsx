import { Link, useParams } from "react-router-dom";
import { api, useFetch } from "../api.js";
import Async from "../components/Async.jsx";

export default function ServiceDetail() {
  const { slug } = useParams();
  const service = useFetch(() => api.service(slug), [slug]);

  return (
    <div className="wrap page prose">
      <p><Link to="/bureaux">Tous les bureaux</Link></p>
      <Async state={service}>
        {(s) => (
          <>
            <p className="meta">Structure {s.code} · {s.effectif} agents</p>
            <h1>{s.nom}</h1>
            <p className="lead">{s.resume}</p>
            <h2>Attributions</h2>
            <ul className="bullets">
              {s.attributions.map((a) => <li key={a}>{a}</li>)}
            </ul>
            <h2>Activités</h2>
            <ul className="bullets">
              {s.activites.map((a) => <li key={a}>{a}</li>)}
            </ul>
            <p><Link className="btn" to="/contact">Contacter la Division</Link></p>
          </>
        )}
      </Async>
    </div>
  );
}
