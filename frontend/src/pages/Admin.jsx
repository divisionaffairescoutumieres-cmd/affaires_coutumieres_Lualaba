import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, formatDate } from "../api.js";
import { LogoMark } from "../components/KubaPattern.jsx";
import AdminAgents from "./AdminAgents.jsx";

const SECTIONS = [
  { id: "overview", label: "Vue générale", title: "Vue générale", eyebrow: "Tableau de bord" },
  { id: "agents", label: "Gestion des agents", title: "Gestion des agents", eyebrow: "Ressources humaines" },
  { id: "news", label: "Actualités", title: "Actualités", eyebrow: "Rédaction" },
  { id: "media", label: "Photos et vidéos", title: "Photos et vidéos", eyebrow: "Médiathèque" },
  { id: "documents", label: "Documents", title: "Documents", eyebrow: "Ressources publiques" },
  { id: "messages", label: "Messages reçus", title: "Messages reçus", eyebrow: "Boîte de contact" },
];

const EMPTY_NEWS = { title: "", summary: "", body: "" };
const EMPTY_DOCUMENT = { title: "", category: "Textes légaux", url: "" };
const EMPTY_MEDIA = { title: "", description: "" };

export default function Admin() {
  const [token, setToken] = useState("");
  const [access, setAccess] = useState("signed-out");
  const [section, setSection] = useState("overview");
  const [input, setInput] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginPending, setLoginPending] = useState(false);

  useEffect(() => {
    document.title = "Administration · Division provinciale des Affaires coutumières du Lualaba";
  }, []);

  useEffect(() => {
    if (!token) return undefined;
    let active = true;
    api.admin.check(token)
      .then(() => active && setAccess("ready"))
      .catch((error) => {
        if (!active) return;
        setToken("");
        setAccess("signed-out");
        setLoginError(error.message);
      });
    return () => { active = false; };
  }, [token]);

  const disconnect = useCallback(() => {
    setToken("");
    setAccess("signed-out");
    setSection("overview");
  }, []);
  const onAuthError = useCallback(() => {
    setLoginError("Votre session a expiré. Connectez-vous à nouveau.");
    disconnect();
  }, [disconnect]);

  async function login(event) {
    event.preventDefault();
    setLoginError("");
    setLoginPending(true);
    try {
      await api.admin.check(input);
      setToken(input);
      setAccess("ready");
      setInput("");
    } catch (error) {
      setLoginError(error.message);
    } finally {
      setLoginPending(false);
    }
  }

  if (access === "checking") return <div className="admin-checking" role="status">Vérification de la session…</div>;
  if (access !== "ready") {
    return (
      <main className="admin-gate">
        <section className="admin-gate-brand" aria-label="Division Provinciale des Affaires Coutumières">
          <div className="admin-gate-mark"><LogoMark /></div>
          <p className="admin-kicker">RDC <span>/</span> Ministère de l’Intérieur <span>/</span> Lualaba</p>
          <h1>Le service public,<br />au quotidien.</h1>
          <p className="admin-gate-note">Espace sécurisé de publication et de gestion du site institutionnel.</p>
          <div className="admin-gate-rule" />
          <span>Division provinciale des Affaires coutumières</span>
        </section>
        <section className="admin-gate-form">
          <Link className="admin-back-link" to="/">← Retour au site public</Link>
          <div className="admin-gate-form-inner">
            <p className="admin-kicker">Accès réservé</p>
            <h2>Connexion</h2>
            <p className="admin-muted">Saisissez votre jeton administrateur pour continuer.</p>
            <form className="admin-form" onSubmit={login}>
              <label htmlFor="admin-token">Jeton d’accès</label>
              <input
                id="admin-token"
                type="password"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                required
                autoComplete="current-password"
                autoFocus
              />
              <button className="admin-primary" type="submit" disabled={loginPending}>
                {loginPending ? "Connexion…" : "Ouvrir l’administration"}
              </button>
              {loginError && <Feedback error={loginError} />}
            </form>
          </div>
          <p className="admin-gate-foot">Session protégée · Lualaba, RDC</p>
        </section>
      </main>
    );
  }

  const current = SECTIONS.find((item) => item.id === section) ?? SECTIONS[0];

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link className="admin-brand" to="/" aria-label="Retour au site public">
          <LogoMark />
          <span><strong>Affaires coutumières</strong><small>Province du Lualaba</small></span>
        </Link>
        <p className="admin-ministry">MINISTÈRE DE L’INTÉRIEUR<br />Sécurité · Décentralisation</p>
        <p className="admin-nav-label">ESPACE DE PUBLICATION</p>
        <nav className="admin-nav" aria-label="Navigation de l’administration">
          {SECTIONS.map((item, index) => (
            <button
              key={item.id}
              type="button"
              className={section === item.id ? "is-current" : ""}
              aria-current={section === item.id ? "page" : undefined}
              onClick={() => setSection(item.id)}
            >
              <span className="admin-nav-index">{String(index + 1).padStart(2, "0")}</span>
              {item.label}
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-bottom">
          <span className="admin-secure"><span /> Session sécurisée</span>
          <Link to="/">Consulter le site public ↗</Link>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <p className="admin-kicker">ADMINISTRATION <span>/</span> {current.eyebrow}</p>
            <h1>{current.title}</h1>
          </div>
          <div className="admin-topbar-actions">
            <span className="admin-session-pill"><i /> Session active</span>
            <button className="admin-quiet-button" type="button" onClick={disconnect}>Se déconnecter</button>
          </div>
        </header>
        {section === "overview" && <Overview token={token} onAuthError={onAuthError} onNavigate={setSection} />}
        {section === "agents" && <AdminAgents token={token} onAuthError={onAuthError} />}
        {section === "news" && <NewsAdmin token={token} onAuthError={onAuthError} />}
        {section === "media" && <MediaAdmin token={token} onAuthError={onAuthError} />}
        {section === "documents" && <DocumentsAdmin token={token} onAuthError={onAuthError} />}
        {section === "messages" && <MessagesAdmin token={token} onAuthError={onAuthError} />}
      </main>
    </div>
  );
}

function useAdminList(loader, token, onAuthError) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await loader(token));
      setError("");
    } catch (requestError) {
      if (requestError.message.includes("Jeton")) onAuthError();
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [loader, onAuthError, token]);
  useEffect(() => { reload(); }, [reload]);
  return { items, loading, error, reload, setError };
}

const loadNews = () => api.news(100);
const loadDocuments = () => api.documents();
const loadMedia = () => api.media();
const loadMessages = (token) => api.admin.messages(token);

function Overview({ token, onAuthError, onNavigate }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    Promise.all([api.news(100), api.media(), api.documents(), api.admin.messages(token), api.admin.agents(token)])
      .then(([news, media, documents, messages, agents]) => active && setData({ news, media, documents, messages, agents }))
      .catch((requestError) => {
        if (!active) return;
        if (requestError.message.includes("Jeton")) onAuthError();
        setError(requestError.message);
      });
    return () => { active = false; };
  }, [token, onAuthError]);

  const stats = data ? [
    { label: "Actualités", value: data.news.length, section: "news" },
    { label: "Photos et vidéos", value: data.media.length, section: "media" },
    { label: "Documents", value: data.documents.length, section: "documents" },
    { label: "Messages reçus", value: data.messages.length, section: "messages" },
    { label: "Agents au registre", value: data.agents.filter((agent) => agent.status !== "sorti").length, section: "agents" },
  ] : [];
  const recent = data ? [
    ...data.news.map((item) => ({ ...item, kind: "Actualité", section: "news" })),
    ...data.media.map((item) => ({ ...item, kind: item.media_type === "video" ? "Vidéo" : "Photo", section: "media" })),
    ...data.agents.map((item) => ({ ...item, title: item.full_name, published_at: item.created_at, kind: "Agent", section: "agents" })),
  ].sort((first, second) => new Date(second.published_at) - new Date(first.published_at)).slice(0, 5) : [];

  return (
    <div className="admin-content">
      <div className="admin-welcome">
        <div><p className="admin-kicker">CENTRE DE PUBLICATION</p><h2>Que souhaitez-vous publier ?</h2></div>
        <p>Les contenus mis à jour ici sont diffusés sur le site de la Division.</p>
      </div>
      {error && <Feedback error={error} />}
      <div className="admin-stat-grid">
        {stats.map((item) => (
          <button type="button" className="admin-stat" key={item.section} onClick={() => onNavigate(item.section)}>
            <span>{item.label}</span><strong>{item.value}</strong><small>Gérer la rubrique ↗</small>
          </button>
        ))}
        {!data && <p className="admin-muted">Chargement des publications…</p>}
      </div>
      <div className="admin-overview-grid">
        <section className="admin-panel admin-quick-panel">
          <div className="admin-panel-head"><div><p className="admin-kicker">NOUVELLE PUBLICATION</p><h2>Créer un contenu</h2></div></div>
          <div className="admin-quick-actions">
            <button type="button" onClick={() => onNavigate("news")}><span>01</span><strong>Rédiger une actualité</strong><small>Texte, résumé et titre</small></button>
            <button type="button" onClick={() => onNavigate("agents")}><span>02</span><strong>Gérer les agents</strong><small>Effectifs, grades et affectations</small></button>
            <button type="button" onClick={() => onNavigate("media")}><span>03</span><strong>Ajouter une photo ou vidéo</strong><small>Fichier, légende et publication</small></button>
            <button type="button" onClick={() => onNavigate("documents")}><span>04</span><strong>Référencer un document</strong><small>Lien vers une ressource publique</small></button>
          </div>
        </section>
        <section className="admin-panel admin-activity-panel">
          <div className="admin-panel-head"><div><p className="admin-kicker">DERNIÈRES MISES EN LIGNE</p><h2>Activité récente</h2></div></div>
          {!data && <p className="admin-muted">Chargement…</p>}
          {data && recent.length === 0 && <p className="admin-empty">Aucune publication pour le moment.</p>}
          {recent.map((item) => (
            <button className="admin-activity-row" type="button" key={`${item.kind}-${item.id}`} onClick={() => onNavigate(item.section)}>
              <span className="admin-activity-type">{item.kind}</span>
              <span className="admin-activity-title">{item.title}</span>
              <time>{formatDate(item.published_at)}</time>
            </button>
          ))}
        </section>
      </div>
    </div>
  );
}

function NewsAdmin({ token, onAuthError }) {
  const { items, loading, error, reload, setError } = useAdminList(loadNews, token, onAuthError);
  const [form, setForm] = useState(EMPTY_NEWS);
  const [editing, setEditing] = useState(null);
  const [saved, setSaved] = useState("");
  const [saving, setSaving] = useState(false);
  const editor = useRef(null);
  const setField = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  async function submit(event) {
    event.preventDefault(); setSaving(true); setError(""); setSaved("");
    try {
      if (editing) await api.admin.updateNews(token, editing, form);
      else await api.admin.createNews(token, form);
      setForm(EMPTY_NEWS); setEditing(null);
      setSaved(editing ? "Les modifications ont été enregistrées." : "L’actualité est publiée.");
      await reload();
    } catch (requestError) { setError(requestError.message); }
    finally { setSaving(false); }
  }

  function startEdit(item) {
    setEditing(item.id); setForm({ title: item.title, summary: item.summary, body: item.body }); setSaved("");
    editor.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function remove(item) {
    if (!window.confirm(`Supprimer « ${item.title} » ?`)) return;
    try {
      await api.admin.deleteNews(token, item.id);
      if (editing === item.id) cancelEdit();
      await reload();
    } catch (requestError) { setError(requestError.message); }
  }

  function cancelEdit() { setEditing(null); setForm(EMPTY_NEWS); setSaved(""); }

  return (
    <div className="admin-content">
      <div className="admin-section-intro"><p>Rédigez les annonces et informations officielles à destination des communautés.</p><span>{items.length} publication{items.length === 1 ? "" : "s"}</span></div>
      <div className="admin-manage-grid">
        <section className="admin-panel admin-editor" ref={editor}>
          <div className="admin-panel-head"><div><p className="admin-kicker">{editing ? "MODIFICATION" : "NOUVEAU TEXTE"}</p><h2>{editing ? "Modifier l’actualité" : "Rédiger une actualité"}</h2></div></div>
          <form className="admin-form" onSubmit={submit}>
            <label>Titre<input name="title" value={form.title} onChange={setField} required minLength={3} maxLength={200} /></label>
            <label>Résumé<input name="summary" value={form.summary} onChange={setField} maxLength={400} placeholder="Phrase d’introduction" /></label>
            <label>Texte<textarea name="body" value={form.body} onChange={setField} required minLength={3} maxLength={10000} rows={9} /></label>
            <div className="admin-form-actions"><button className="admin-primary" type="submit" disabled={saving}>{saving ? "Enregistrement…" : editing ? "Enregistrer les modifications" : "Publier l’actualité"}</button>{editing && <button className="admin-secondary" type="button" onClick={cancelEdit}>Annuler</button>}</div>
            {saved && <Feedback message={saved} />}{error && <Feedback error={error} />}
          </form>
        </section>
        <section className="admin-panel admin-list-panel">
          <div className="admin-panel-head"><div><p className="admin-kicker">ARCHIVES</p><h2>Actualités publiées</h2></div></div>
          <ItemLoading loading={loading} error={error} />
          {!loading && items.length === 0 && <p className="admin-empty">Aucune actualité publiée.</p>}
          <div className="admin-record-list">
            {items.map((item) => (
              <article className="admin-record" key={item.id}>
                <div className="admin-record-meta"><span>ACTUALITÉ</span><time>{formatDate(item.published_at)}</time></div>
                <h3>{item.title}</h3><p>{item.summary || item.body}</p>
                <RecordActions onEdit={() => startEdit(item)} onDelete={() => remove(item)} />
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function DocumentsAdmin({ token, onAuthError }) {
  const { items, loading, error, reload, setError } = useAdminList(loadDocuments, token, onAuthError);
  const [form, setForm] = useState(EMPTY_DOCUMENT);
  const [file, setFile] = useState(null);
  const [editing, setEditing] = useState(null);
  const [saved, setSaved] = useState("");
  const [saving, setSaving] = useState(false);
  const editor = useRef(null);
  const setField = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  async function submit(event) {
    event.preventDefault(); setSaving(true); setError(""); setSaved("");
    try {
      if (editing) await api.admin.updateDocument(token, editing, form);
      else if (file) {
        if (file.size > 50 * 1024 * 1024) throw new Error("Le fichier dépasse la limite de 50 Mo.");
        const payload = new FormData();
        payload.append("title", form.title);
        payload.append("category", form.category);
        payload.append("file", file);
        await api.admin.uploadDocument(token, payload);
      } else await api.admin.createDocument(token, form);
      setForm(EMPTY_DOCUMENT); setFile(null); setEditing(null);
      setSaved(editing ? "Le document a été modifié." : "Le document a été ajouté.");
      await reload();
    } catch (requestError) { setError(requestError.message); }
    finally { setSaving(false); }
  }

  function startEdit(item) {
    setEditing(item.id); setForm({ title: item.title, category: item.category, url: item.url }); setFile(null); setSaved("");
    editor.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function remove(item) {
    if (!window.confirm(`Retirer « ${item.title} » de la documentation ?`)) return;
    try {
      await api.admin.deleteDocument(token, item.id);
      if (editing === item.id) cancelEdit();
      await reload();
    } catch (requestError) { setError(requestError.message); }
  }

  function cancelEdit() { setEditing(null); setForm(EMPTY_DOCUMENT); setFile(null); setSaved(""); }

  return (
    <div className="admin-content">
      <div className="admin-section-intro"><p>Gérez les textes légaux, formulaires et ressources accessibles au public.</p><span>{items.length} document{items.length === 1 ? "" : "s"}</span></div>
      <div className="admin-manage-grid">
        <section className="admin-panel admin-editor" ref={editor}>
          <div className="admin-panel-head"><div><p className="admin-kicker">{editing ? "MODIFICATION" : "RESSOURCE PUBLIQUE"}</p><h2>{editing ? "Modifier le document" : "Ajouter un document"}</h2></div></div>
          <form className="admin-form" onSubmit={submit}>
            <label>Titre<input name="title" value={form.title} onChange={setField} required minLength={3} maxLength={200} /></label>
            <label>Catégorie<input name="category" value={form.category} onChange={setField} required minLength={2} maxLength={80} /></label>
            {!editing && <label>Fichier à téléverser<input type="file" accept=".csv,.doc,.docx,.odt,.pdf,.ppt,.pptx,.txt,.xls,.xlsx" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /></label>}
            {file && <p className="admin-muted">Fichier sélectionné : {file.name}</p>}
            <label>Ou adresse du fichier<input name="url" value={form.url} onChange={setField} required={!file} maxLength={500} placeholder="https://… ou /uploads/document.pdf" /></label>
            <div className="admin-form-actions"><button className="admin-primary" type="submit" disabled={saving}>{saving ? "Enregistrement…" : editing ? "Enregistrer les modifications" : "Ajouter à la documentation"}</button>{editing && <button className="admin-secondary" type="button" onClick={cancelEdit}>Annuler</button>}</div>
            {saved && <Feedback message={saved} />}{error && <Feedback error={error} />}
          </form>
        </section>
        <section className="admin-panel admin-list-panel">
          <div className="admin-panel-head"><div><p className="admin-kicker">BIBLIOTHÈQUE</p><h2>Documents en ligne</h2></div></div>
          <ItemLoading loading={loading} error={error} />
          {!loading && items.length === 0 && <p className="admin-empty">Aucun document publié.</p>}
          <div className="admin-record-list">
            {items.map((item) => (
              <article className="admin-record" key={item.id}>
                <div className="admin-record-meta"><span>{item.category}</span><time>{formatDate(item.published_at)}</time></div>
                <h3>{item.title}</h3><a className="admin-file-link" href={item.url} target="_blank" rel="noreferrer">Ouvrir le fichier ↗</a>
                <RecordActions onEdit={() => startEdit(item)} onDelete={() => remove(item)} />
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function MediaAdmin({ token, onAuthError }) {
  const { items, loading, error, reload, setError } = useAdminList(loadMedia, token, onAuthError);
  const [form, setForm] = useState(EMPTY_MEDIA);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [editing, setEditing] = useState(null);
  const [saved, setSaved] = useState("");
  const [saving, setSaving] = useState(false);
  const editor = useRef(null);
  const setField = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  useEffect(() => {
    if (!file) { setPreview(""); return undefined; }
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  async function submit(event) {
    event.preventDefault(); setSaving(true); setError(""); setSaved("");
    try {
      if (editing) {
        await api.admin.updateMedia(token, editing, form);
        setSaved("Les informations du média ont été modifiées.");
      } else {
        if (!file) throw new Error("Choisissez une photo ou une vidéo.");
        if (file.size > 50 * 1024 * 1024) throw new Error("Le fichier dépasse la limite de 50 Mo.");
        const payload = new FormData();
        payload.append("title", form.title);
        payload.append("description", form.description);
        payload.append("file", file);
        await api.admin.createMedia(token, payload);
        setSaved("Le média est publié.");
      }
      setForm(EMPTY_MEDIA); setFile(null); setEditing(null);
      await reload();
    } catch (requestError) { setError(requestError.message); }
    finally { setSaving(false); }
  }

  function startEdit(item) {
    setEditing(item.id); setForm({ title: item.title, description: item.description }); setFile(null); setSaved("");
    editor.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function remove(item) {
    if (!window.confirm(`Supprimer définitivement « ${item.title} » et son fichier ?`)) return;
    try {
      await api.admin.deleteMedia(token, item.id);
      if (editing === item.id) cancelEdit();
      await reload();
    } catch (requestError) { setError(requestError.message); }
  }

  function cancelEdit() { setEditing(null); setForm(EMPTY_MEDIA); setFile(null); setSaved(""); }

  return (
    <div className="admin-content">
      <div className="admin-section-intro"><p>Publiez les images et vidéos des activités de la Division. Elles apparaîtront dans la médiathèque et le fil des publications récentes.</p><span>{items.length} média{items.length === 1 ? "" : "s"} · 50 Mo maximum</span></div>
      <div className="admin-media-layout">
        <section className="admin-panel admin-editor" ref={editor}>
          <div className="admin-panel-head"><div><p className="admin-kicker">{editing ? "LÉGENDE" : "NOUVEAU MÉDIA"}</p><h2>{editing ? "Modifier la publication" : "Publier un média"}</h2></div></div>
          <form className="admin-form" onSubmit={submit}>
            {!editing && <label className={`admin-dropzone ${file ? "has-file" : ""}`}>
              <input type="file" accept="image/*,video/*" onChange={(event) => setFile(event.target.files?.[0] ?? null)} required />
              {preview ? (
                file?.type.startsWith("video/") ? <video src={preview} controls muted /> : <img src={preview} alt="Aperçu du fichier sélectionné" />
              ) : <span className="admin-drop-copy"><strong>Choisir une photo ou une vidéo</strong><small>JPG, PNG, WebP, MP4, WebM · 50 Mo maximum</small></span>}
            </label>}
            {editing && <MediaPreview item={items.find((item) => item.id === editing)} />}
            <label>Titre<input name="title" value={form.title} onChange={setField} required minLength={3} maxLength={160} /></label>
            <label>Légende<textarea name="description" value={form.description} onChange={setField} maxLength={2000} rows={4} placeholder="Contexte, lieu ou personnes représentées" /></label>
            <div className="admin-form-actions"><button className="admin-primary" type="submit" disabled={saving}>{saving ? "Enregistrement…" : editing ? "Enregistrer la légende" : "Publier dans la galerie"}</button>{editing && <button className="admin-secondary" type="button" onClick={cancelEdit}>Annuler</button>}</div>
            {saved && <Feedback message={saved} />}{error && <Feedback error={error} />}
          </form>
        </section>
        <section className="admin-panel admin-media-library">
          <div className="admin-panel-head"><div><p className="admin-kicker">CONTENUS EN LIGNE</p><h2>Médiathèque</h2></div></div>
          <ItemLoading loading={loading} error={error} />
          {!loading && items.length === 0 && <p className="admin-empty">La médiathèque est encore vide.</p>}
          <div className="admin-media-grid">
            {items.map((item) => (
              <article className="admin-media-card" key={item.id}>
                <MediaPreview item={item} />
                <div className="admin-media-card-copy"><div className="admin-record-meta"><span>{item.media_type === "video" ? "VIDÉO" : "PHOTO"}</span><time>{formatDate(item.published_at)}</time></div><h3>{item.title}</h3>{item.description && <p>{item.description}</p>}<RecordActions onEdit={() => startEdit(item)} onDelete={() => remove(item)} /></div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function MediaPreview({ item }) {
  if (!item) return null;
  return item.media_type === "video"
    ? <video className="admin-media-preview" src={item.url} controls preload="metadata" />
    : <img className="admin-media-preview" src={item.url} alt={item.title} loading="lazy" />;
}

function MessagesAdmin({ token, onAuthError }) {
  const { items, loading, error, reload, setError } = useAdminList(loadMessages, token, onAuthError);
  async function remove(item) {
    if (!window.confirm(`Supprimer le message « ${item.subject} » ?`)) return;
    try { await api.admin.deleteMessage(token, item.id); await reload(); }
    catch (requestError) { setError(requestError.message); }
  }

  return (
    <div className="admin-content">
      <div className="admin-section-intro"><p>Les demandes reçues depuis le formulaire de contact du site.</p><span>{items.length} message{items.length === 1 ? "" : "s"}</span></div>
      <section className="admin-panel admin-list-panel">
        <div className="admin-panel-head"><div><p className="admin-kicker">BOÎTE DE CONTACT</p><h2>Messages reçus</h2></div></div>
        <ItemLoading loading={loading} error={error} />
        {!loading && items.length === 0 && <p className="admin-empty">Aucun message reçu.</p>}
        <div className="admin-record-list">
          {items.map((item) => (
            <article className="admin-record" key={item.id}>
              <div className="admin-record-meta"><span>{item.name} · <a href={`mailto:${item.email}`}>{item.email}</a></span><time>{formatDate(item.created_at)}</time></div>
              <h3>{item.subject}</h3><p className="admin-message-body">{item.message}</p>
              <RecordActions onDelete={() => remove(item)} />
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function ItemLoading({ loading, error }) {
  if (loading) return <p className="admin-muted">Chargement des contenus…</p>;
  if (error) return <Feedback error={error} />;
  return null;
}

function RecordActions({ onEdit, onDelete }) {
  return (
    <div className="admin-record-actions">
      {onEdit && <button type="button" onClick={onEdit}>Modifier</button>}
      {onDelete && <button className="is-danger" type="button" onClick={onDelete}>Supprimer</button>}
    </div>
  );
}

function Feedback({ message, error }) {
  return <p className={`admin-feedback ${error ? "is-error" : "is-success"}`} role={error ? "alert" : "status"}>{error || message}</p>;
}
