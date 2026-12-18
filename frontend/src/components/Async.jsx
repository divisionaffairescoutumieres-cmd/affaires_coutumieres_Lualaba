/** Affiche chargement, erreur (avec « Réessayer ») ou le contenu. */
export default function Async({ state, children }) {
  if (state.loading) return <p className="status" role="status">Chargement…</p>;
  if (state.error)
    return (
      <div className="status status-error" role="alert">
        <p>{state.error.message}</p>
        <button type="button" className="btn btn-small" onClick={state.retry}>
          Réessayer
        </button>
      </div>
    );
  return children(state.data);
}
