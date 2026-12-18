import { useEffect, useMemo, useState } from "react";
import { api, formatDate } from "../api.js";

const EMPTY = {
  full_name: "",
  grade: "",
  level: "province",
  unit_name: "Direction provinciale",
  position: "",
  status: "en_poste",
  assigned_at: "",
  is_public: false,
};

const LEVELS = [
  { id: "province", label: "Province" },
  { id: "territoire", label: "Territoires" },
  { id: "antenne", label: "Antennes" },
];

const STATUS = {
  en_poste: "En poste",
  en_conge: "En congé",
  detache: "Détaché",
  sorti: "Sorti des effectifs",
};

export default function AdminAgents({ token, onAuthError }) {
  const [agents, setAgents] = useState([]);
  const [division, setDivision] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [query, setQuery] = useState("");
  const [levelFilter, setLevelFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [savedAvatar, setSavedAvatar] = useState("");

  useEffect(() => {
    if (!avatarFile) { setAvatarPreview(""); return undefined; }
    const url = URL.createObjectURL(avatarFile);
    setAvatarPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [avatarFile]);

  async function reload() {
    setLoading(true);
    try {
      const [staff, structure] = await Promise.all([api.admin.agents(token), api.division()]);
      setAgents(staff);
      setDivision(structure);
      setError("");
    } catch (requestError) {
      if (requestError.message.includes("Jeton")) onAuthError();
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { reload(); }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const expectedByLevel = useMemo(() => division ? Object.fromEntries(
    LEVELS.map(({ id }) => [id, division.grades.reduce((sum, grade) => sum + grade[id], 0)]),
  ) : {}, [division]);
  const activeAgents = agents.filter((agent) => agent.status !== "sorti");
  const filtered = agents.filter((agent) => {
    const text = `${agent.full_name} ${agent.grade} ${agent.unit_name} ${agent.position}`.toLocaleLowerCase("fr");
    return text.includes(query.toLocaleLowerCase("fr"))
      && (levelFilter === "all" || agent.level === levelFilter)
      && (statusFilter === "all" || agent.status === statusFilter);
  });

  function setField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function changeLevel(event) {
    const level = event.target.value;
    setForm((current) => ({
      ...current,
      level,
      unit_name: level === "province" ? "Direction provinciale" : "",
    }));
  }

  function resetForm() {
    setForm(EMPTY);
    setEditing(null);
    setAvatarFile(null);
    setSavedAvatar("");
    setFeedback("");
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setFeedback("");
    const payload = { ...form, assigned_at: form.assigned_at || null };
    try {
      if (form.is_public && !avatarFile && !savedAvatar) {
        setError("Ajoutez une photo avant de publier cette fiche.");
        return;
      }
      let savedId = editing;
      if (editing) await api.admin.updateAgent(token, editing, payload);
      else {
        const created = await api.admin.createAgent(token, payload);
        savedId = created.id;
        setEditing(savedId);
      }
      if (avatarFile) {
        const data = new FormData();
        data.append("file", avatarFile);
        await api.admin.uploadAgentAvatar(token, savedId, data);
      }
      const savedMessage = editing ? "La fiche de l’agent a été mise à jour." : "L’agent a été ajouté au registre.";
      resetForm();
      setFeedback(savedMessage);
      await reload();
    } catch (requestError) {
      if (requestError.message.includes("Jeton")) onAuthError();
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  function editAgent(agent) {
    setEditing(agent.id);
    setFeedback("");
    setForm({
      full_name: agent.full_name,
      grade: agent.grade,
      level: agent.level,
      unit_name: agent.unit_name,
      position: agent.position,
      status: agent.status,
      assigned_at: agent.assigned_at || "",
      is_public: Boolean(agent.is_public),
    });
    setAvatarFile(null);
    setSavedAvatar(agent.avatar_url || "");
    document.querySelector(".admin-agent-editor")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function removeAgent(agent) {
    if (!window.confirm(`Retirer ${agent.full_name} du registre des agents ?`)) return;
    try {
      await api.admin.deleteAgent(token, agent.id);
      if (editing === agent.id) resetForm();
      await reload();
      setFeedback("La fiche a été retirée du registre.");
    } catch (requestError) {
      if (requestError.message.includes("Jeton")) onAuthError();
      setError(requestError.message);
    }
  }

  function exportCsv() {
    const columns = ["Nom complet", "Grade", "Niveau", "Entité ou bureau", "Fonction", "Statut", "Date d’affectation"];
    const escape = (value) => {
      const text = String(value ?? "");
      const safe = /^[=+@\-\t\r]/.test(text) ? `'${text}` : text;
      return `"${safe.replaceAll('"', '""')}"`;
    };
    const rows = filtered.map((agent) => [
      agent.full_name,
      agent.grade,
      LEVELS.find(({ id }) => id === agent.level)?.label,
      agent.unit_name,
      agent.position,
      STATUS[agent.status],
      agent.assigned_at,
    ]);
    const blob = new Blob(["\ufeff", [columns, ...rows].map((row) => row.map(escape).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "registre-agents-lualaba.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="admin-content agents-page">
      <div className="admin-section-intro">
        <p>Registre interne aligné sur les grades et les effectifs du cadre organique.</p>
        <span>Accès réservé à l’administration</span>
      </div>

      <div className="agent-summary-grid">
        <Summary label="Postes prévus" value={Object.values(expectedByLevel).reduce((sum, count) => sum + count, 0)} note="Cadre organique" tone="blue" />
        <Summary label="Agents au registre" value={activeAgents.length} note={`${agents.length} fiches au total`} tone="red" />
        <Summary label="Postes à pourvoir" value={Math.max(0, Object.values(expectedByLevel).reduce((sum, count) => sum + count, 0) - activeAgents.length)} note="Estimation selon le registre" tone="gold" />
      </div>

      <section className="admin-panel agent-org-panel">
        <div className="admin-panel-head">
          <div><p className="admin-kicker">SUIVI DES EFFECTIFS</p><h2>Répartition prévue et enregistrée</h2></div>
          <span className="agent-legend"><i /> Référentiel du cadre organique</span>
        </div>
        <div className="agent-org-table-wrap">
          <table className="agent-org-table">
            <thead><tr><th>Niveau</th><th>Effectif prévu</th><th>Agents au registre</th><th>Écart à couvrir</th></tr></thead>
            <tbody>{LEVELS.map((level) => {
              const actual = activeAgents.filter((agent) => agent.level === level.id).length;
              const expected = expectedByLevel[level.id] ?? 0;
              return <tr key={level.id}>
                <th scope="row">{level.label}</th>
                <td>{expected}</td>
                <td>{actual}</td>
                <td><span className={`agent-gap ${actual > expected ? "is-over" : ""}`}>{actual - expected > 0 ? `+${actual - expected} au-dessus` : `${expected - actual} à pourvoir`}</span></td>
              </tr>;
            })}</tbody>
          </table>
        </div>
        {division && <details className="agent-grade-details">
          <summary>Voir le détail des effectifs par grade</summary>
          <div className="agent-org-table-wrap">
            <table className="agent-org-table agent-grade-table">
              <thead><tr><th>Grade</th>{LEVELS.map((level) => <th key={level.id}>{level.label}<small>Prévu / inscrit</small></th>)}</tr></thead>
              <tbody>{division.grades.map((grade) => <tr key={grade.grade}>
                <th scope="row">{grade.grade}</th>
                {LEVELS.map((level) => {
                  const actual = activeAgents.filter((agent) => agent.grade === grade.grade && agent.level === level.id).length;
                  return <td key={level.id}><strong>{grade[level.id]}</strong><span> / {actual}</span></td>;
                })}
              </tr>)}</tbody>
            </table>
          </div>
        </details>}
      </section>

      <div className="admin-agent-workspace">
        <section className="admin-panel admin-agent-editor admin-editor">
          <div className="admin-panel-head">
            <div><p className="admin-kicker">{editing ? "MISE À JOUR" : "NOUVEAU DOSSIER"}</p><h2>{editing ? "Modifier l’agent" : "Ajouter un agent"}</h2></div>
            {editing && <button className="admin-secondary" type="button" onClick={resetForm}>Annuler</button>}
          </div>
          <p className="agent-privacy-note">Les dossiers restent privés. Seuls le nom, la fonction et la photo seront visibles sur la page publique après activation de la publication.</p>
          <form className="admin-form" onSubmit={submit}>
            <label>Nom complet<input name="full_name" autoComplete="name" value={form.full_name} onChange={setField} required minLength={3} maxLength={160} placeholder="Ex. Marie Kabeya" /></label>
            <label>Grade prévu au cadre organique
              <select name="grade" value={form.grade} onChange={setField} required>
                <option value="">Choisir un grade</option>
                {division?.grades.map((grade) => <option key={grade.grade} value={grade.grade}>{grade.grade}</option>)}
              </select>
            </label>
            <label>Niveau d’affectation<select name="level" value={form.level} onChange={changeLevel}>
              {LEVELS.map((level) => <option key={level.id} value={level.id}>{level.label}</option>)}
            </select></label>
            {form.level === "province" ? (
              <label>Bureau / structure<select name="unit_name" value={form.unit_name} onChange={setField} required>
                <option value="Direction provinciale">Direction provinciale</option>
                {division?.services.map((service) => <option key={service.slug} value={service.nom}>{service.nom}</option>)}
              </select></label>
            ) : (
              <label>{form.level === "territoire" ? "Territoire d’affectation" : "Secteur ou chefferie"}<input name="unit_name" value={form.unit_name} onChange={setField} required minLength={2} maxLength={160} placeholder={form.level === "territoire" ? "Nom du territoire" : "Nom du secteur ou de la chefferie"} /></label>
            )}
            <label>Fonction exercée <span className="field-optional">Facultatif</span><input name="position" value={form.position} onChange={setField} maxLength={160} placeholder="Ex. Secrétaire de la Division" /></label>
            <div className="agent-publication-box">
              <div className="agent-avatar-upload">
                <div className="agent-avatar-preview">{avatarPreview || savedAvatar ? <img src={avatarPreview || savedAvatar} alt="Aperçu de la photo de l’agent" /> : <span>Photo</span>}</div>
                <label>Photo de l’agent<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setAvatarFile(event.target.files?.[0] || null)} /><small>JPG, PNG ou WebP · 5 Mo maximum</small></label>
                {savedAvatar && editing && <button type="button" className="admin-secondary" onClick={async () => { try { await api.admin.deleteAgentAvatar(token, editing); setSavedAvatar(""); setForm((current) => ({ ...current, is_public: false })); await reload(); } catch (e) { setError(e.message); } }}>Retirer la photo</button>}
              </div>
              <label className="agent-publish-toggle"><input type="checkbox" name="is_public" checked={form.is_public} onChange={(event) => setForm((current) => ({ ...current, is_public: event.target.checked }))} disabled={form.status === "sorti"} /><span><strong>Publier sur « Info sur les agents »</strong><small>La fiche publique affichera uniquement le nom, la fonction et la photo. Vérifiez que l’agent est informé de cette publication.</small></span></label>
            </div>
            <div className="agent-form-row">
              <label>Statut<select name="status" value={form.status} onChange={setField}>{Object.entries(STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
              <label>Date d’affectation<input type="date" name="assigned_at" value={form.assigned_at} onChange={setField} /></label>
            </div>
            {form.grade && division && <p className="agent-quota-hint">Prévision pour ce grade au niveau {LEVELS.find(({ id }) => id === form.level)?.label.toLocaleLowerCase("fr")} : <strong>{division.grades.find(({ grade }) => grade === form.grade)?.[form.level] ?? 0} poste(s)</strong></p>}
            <div className="admin-form-actions"><button className="admin-primary" type="submit" disabled={saving || !division}>{saving ? "Enregistrement…" : editing ? "Enregistrer la fiche" : "Ajouter au registre"}</button></div>
            {feedback && <Feedback message={feedback} />}{error && <Feedback error={error} />}
          </form>
        </section>

        <section className="admin-panel agent-roster-panel">
          <div className="admin-panel-head">
            <div><p className="admin-kicker">DOSSIERS DU PERSONNEL</p><h2>Registre des agents</h2></div>
            <button type="button" className="admin-secondary agent-export" onClick={exportCsv} disabled={!filtered.length}>Exporter CSV</button>
          </div>
          <div className="agent-filters">
            <label className="agent-search"><span className="sr-only">Rechercher un agent</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher par nom, grade, bureau…" /></label>
            <label><span className="sr-only">Filtrer par niveau</span><select value={levelFilter} onChange={(event) => setLevelFilter(event.target.value)}><option value="all">Tous les niveaux</option>{LEVELS.map((level) => <option key={level.id} value={level.id}>{level.label}</option>)}</select></label>
            <label><span className="sr-only">Filtrer par statut</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">Tous les statuts</option>{Object.entries(STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          </div>
          {loading && <p className="admin-muted" role="status">Chargement du registre…</p>}
          {!loading && error && <Feedback error={error} />}
          {!loading && !error && filtered.length === 0 && <p className="admin-empty">{agents.length ? "Aucun agent ne correspond à ces critères." : "Le registre est vide. Ajoutez le premier agent pour commencer le suivi."}</p>}
          <div className="agent-roster-list">
            {!loading && filtered.map((agent) => <AgentCard key={agent.id} agent={agent} onEdit={() => editAgent(agent)} onDelete={() => removeAgent(agent)} />)}
          </div>
          <p className="agent-list-count">{filtered.length} résultat{filtered.length === 1 ? "" : "s"} sur {agents.length} agent{agents.length === 1 ? "" : "s"}</p>
        </section>
      </div>
    </div>
  );
}

function Summary({ label, value, note, tone }) {
  return <article className={`agent-summary-card tone-${tone}`}><span>{label}</span><strong>{value}</strong><small>{note}</small></article>;
}

function AgentCard({ agent, onEdit, onDelete }) {
  const initials = agent.full_name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toLocaleUpperCase("fr");
  return (
    <article className={`agent-card ${agent.status === "sorti" ? "is-inactive" : ""}`}>
      <div className="agent-avatar" aria-hidden="true">{agent.avatar_url ? <img src={agent.avatar_url} alt="" /> : initials}</div>
      <div className="agent-card-copy">
        <div className="agent-card-heading"><h3>{agent.full_name}</h3><span className={`agent-status status-${agent.status}`}>{STATUS[agent.status]}</span><span className={`agent-public-badge ${agent.is_public ? "is-public" : ""}`}>{agent.is_public ? "Publié" : "Privé"}</span></div>
        <p>{agent.grade}{agent.position ? ` · ${agent.position}` : ""}</p>
        <div className="agent-card-meta"><span>{agent.unit_name}</span>{agent.assigned_at && <time dateTime={agent.assigned_at}>Depuis le {formatDate(agent.assigned_at)}</time>}</div>
      </div>
      <div className="admin-record-actions"><button type="button" onClick={onEdit}>Modifier</button><button className="is-danger" type="button" onClick={onDelete}>Retirer</button></div>
    </article>
  );
}

function Feedback({ message, error }) {
  return <p className={`admin-feedback ${error ? "is-error" : "is-success"}`} role={error ? "alert" : "status"}>{error || message}</p>;
}
