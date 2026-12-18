import { api, useFetch } from "../api.js";
import Async from "../components/Async.jsx";

const COLUMNS = [
  { key: "province", label: "Division Provinciale" },
  { key: "territoire", label: "Bureau du Territoire" },
  { key: "antenne", label: "Antenne du Secteur ou de la Chefferie" },
];

export default function About() {
  const division = useFetch(() => api.division());

  return (
    <div className="wrap page">
      <h1>Qui sommes-nous</h1>
      <Async state={division}>
        {(d) => (
          <>
            <p className="lead">
              La {d.name} assiste le Gouverneur de Province dans ses prérogatives constitutionnelles ayant
              trait aux affaires coutumières. Son organisation est fixée par son cadre organique.
            </p>

            <h2>Notre mission</h2>
            <ul className="ruled">
              {d.mission.map((m) => (
                <li key={m.titre} className="ruled-row">
                  <h3>{m.titre}</h3>
                  <p>{m.texte}</p>
                </li>
              ))}
            </ul>

            <h2>Une organisation à trois niveaux</h2>
            <ol className="levels">
              {d.niveaux.map((n) => (
                <li key={n.id}>
                  <h3>{n.nom}</h3>
                  <p className="levels-count">{n.effectif} agents</p>
                  <p>{n.description}</p>
                </li>
              ))}
            </ol>

            <h2>Effectifs par grade</h2>
            <div className="table-scroll" tabIndex={0} role="region" aria-label="Tableau des effectifs par grade">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Grade</th>
                    {COLUMNS.map((c) => (
                      <th key={c.key} scope="col" className="num">{c.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {d.grades.map((g) => (
                    <tr key={g.grade}>
                      <th scope="row">{g.grade}</th>
                      {COLUMNS.map((c) => (
                        <td key={c.key} className="num">{g[c.key] || "–"}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">Total</th>
                    {COLUMNS.map((c) => (
                      <td key={c.key} className="num">{d.grades.reduce((sum, g) => sum + g[c.key], 0)}</td>
                    ))}
                  </tr>
                </tfoot>
              </table>
            </div>
            <p className="note">Source : {d.source}.</p>
          </>
        )}
      </Async>
    </div>
  );
}
