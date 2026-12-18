import { useState } from "react";
import { api, useFetch } from "../api.js";

const EMPTY = { name: "", email: "", subject: "", message: "", website: "" };
const LABELS = { adresse: "Adresse", telephone: "Téléphone", email: "Courriel", horaires: "Horaires d'ouverture" };

export default function Contact() {
  const division = useFetch(() => api.division());
  const [form, setForm] = useState(EMPTY);
  const [status, setStatus] = useState({ type: "idle", text: "" });

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setStatus({ type: "sending", text: "Envoi en cours…" });
    try {
      const res = await api.contact(form);
      setForm(EMPTY);
      setStatus({ type: "ok", text: res.message });
    } catch (err) {
      setStatus({ type: "error", text: err.message });
    }
  }

  const coordinates = division.data
    ? Object.entries(division.data.contact).filter(([, value]) => value)
    : [];

  return (
    <div className="wrap page contact-grid">
      <div>
        <h1>Contact</h1>
        <p className="lead">Une question sur un bureau, un document ou une démarche ? Écrivez-nous.</p>
        {coordinates.length > 0 && (
          <dl className="coordinates">
            {coordinates.map(([key, value]) => (
              <div key={key}>
                <dt>{LABELS[key] ?? key}</dt>
                <dd>
                  {key === "email" ? <a href={`mailto:${value}`}>{value}</a>
                    : key === "telephone" ? <a href={`tel:${value.replace(/[^+\d]/g, "")}`}>{value}</a>
                      : value}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      <form onSubmit={submit} noValidate={false} className="form">
        <label>
          Nom complet
          <input value={form.name} onChange={set("name")} required minLength={2} maxLength={120} autoComplete="name" />
        </label>
        <label>
          Adresse électronique
          <input type="email" value={form.email} onChange={set("email")} required autoComplete="email" />
        </label>
        <label>
          Objet
          <input value={form.subject} onChange={set("subject")} required minLength={3} maxLength={160} />
        </label>
        <label>
          Message
          <textarea value={form.message} onChange={set("message")} required minLength={10} maxLength={4000} rows={6} />
        </label>
        {/* Champ piège anti-robots : masqué pour les personnes. */}
        <div className="hp" aria-hidden="true">
          <label>
            Ne pas remplir
            <input tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} />
          </label>
        </div>
        <button className="btn" type="submit" disabled={status.type === "sending"}>
          Envoyer le message
        </button>
        {status.text && (
          <p className={`status ${status.type === "error" ? "status-error" : ""}`} role={status.type === "error" ? "alert" : "status"}>
            {status.text}
          </p>
        )}
      </form>
    </div>
  );
}
