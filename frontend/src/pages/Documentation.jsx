import { api, formatDate, useFetch } from "../api.js";
import Async from "../components/Async.jsx";

function groupByCategory(docs) {
  return docs.reduce((acc, d) => {
    (acc[d.category] ||= []).push(d);
    return acc;
  }, {});
}

export default function Documentation() {
  const documents = useFetch(() => api.documents());

  return (
    <div className="wrap page">
      <h1>Documentation</h1>
      <p className="lead">Textes légaux, formulaires et rapports publiés par la Division.</p>
      <Async state={documents}>
        {(docs) =>
          docs.length === 0 ? (
            <p>Aucun document n'est publié pour le moment. Les textes et formulaires apparaîtront ici.</p>
          ) : (
            Object.entries(groupByCategory(docs)).map(([category, items]) => (
              <section key={category}>
                <h2>{category}</h2>
                <ul className="ruled">
                  {items.map((d) => (
                    <li key={d.id} className="ruled-row ruled-link">
                      <a href={d.url} target="_blank" rel="noopener noreferrer">{d.title}</a>
                      <time className="meta" dateTime={d.published_at}>{formatDate(d.published_at)}</time>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )
        }
      </Async>
    </div>
  );
}
