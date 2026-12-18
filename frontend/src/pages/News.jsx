import Async from "../components/Async.jsx";
import PublicationFeed, { usePublicationItems } from "../components/PublicationFeed.jsx";

export default function News() {
  const { state } = usePublicationItems(100, 50);

  return (
    <div className="wrap page">
      <h1>Actualités</h1>
      <p className="lead">Informations, reportages photographiques et vidéos des activités de la Division.</p>
      <Async state={state}>{(items) => <PublicationFeed items={items} />}</Async>
    </div>
  );
}
