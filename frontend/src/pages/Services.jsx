import { Link } from "react-router-dom";
import { api, useFetch } from "../api.js";
import Async from "../components/Async.jsx";

export default function Services() {
  const division = useFetch(() => api.division());

  return (
    <div className="wrap page">
      <h1>Nos bureaux</h1>
      <p className="lead">
        La Division Provinciale compte un secrétariat et cinq bureaux. Chacun a ses attributions propres et
        rend compte au Chef de Division.
      </p>
      <Async state={division}>
        {(d) => (
          <ul className="ruled">
            {d.services.map((s) => (
              <li key={s.slug} className="ruled-row ruled-link">
                <div>
                  <p className="meta">Structure {s.code}</p>
                  <h2 className="h3"><Link to={`/bureaux/${s.slug}`}>{s.nom}</Link></h2>
                  <p>{s.resume}</p>
                </div>
                <span className="meta">{s.effectif} agents</span>
              </li>
            ))}
          </ul>
        )}
      </Async>
    </div>
  );
}
