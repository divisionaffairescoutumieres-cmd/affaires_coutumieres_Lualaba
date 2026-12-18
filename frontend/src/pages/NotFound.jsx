import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="wrap page">
      <h1>Page introuvable</h1>
      <p>L'adresse demandée n'existe pas ou a été déplacée.</p>
      <p><Link className="btn" to="/">Retourner à l'accueil</Link></p>
    </div>
  );
}
