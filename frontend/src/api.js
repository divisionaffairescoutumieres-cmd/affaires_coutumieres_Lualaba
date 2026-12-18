import { useEffect, useState } from "react";

const BASE = import.meta.env.VITE_API_URL ?? "";

async function request(path, { method = "GET", body, token } = {}) {
  const headers = {};
  const isFormData = body instanceof FormData;
  if (body && !isFormData) headers["Content-Type"] = "application/json";
  if (token) headers["X-Admin-Token"] = token;

  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
    });
  } catch {
    throw new Error("Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.");
  }

  if (!res.ok) {
    let message = `Erreur ${res.status}`;
    try {
      const data = await res.json();
      if (typeof data.detail === "string") {
        message = data.detail;
      } else if (Array.isArray(data.detail)) {
        const fields = data.detail.map((d) => d.loc?.slice(1).join(".")).filter(Boolean);
        message = `Certains champs sont invalides : ${fields.join(", ")}.`;
      }
    } catch {
      /* réponse sans JSON : on garde le message par défaut */
    }
    throw new Error(message);
  }
  return res.status === 204 ? null : res.json();
}

export const api = {
  pushConfig: () => request("/api/push/config"),
  savePushSubscription: (body) => request("/api/push/subscriptions", { method: "POST", body }),
  removePushSubscription: (body) => request("/api/push/unsubscribe", { method: "POST", body }),
  division: () => request("/api/division"),
  service: (slug) => request(`/api/services/${slug}`),
  news: (limit = 20) => request(`/api/news?limit=${limit}`),
  newsItem: (id) => request(`/api/news/${id}`),
  documents: () => request("/api/documents"),
  media: () => request("/api/media"),
  publicAgents: () => request("/api/agents"),
  contact: (body) => request("/api/contact", { method: "POST", body }),
  admin: {
    check: (token) => request("/api/admin/check", { token }),
    agents: (token) => request("/api/admin/agents", { token }),
    createAgent: (token, body) => request("/api/admin/agents", { method: "POST", body, token }),
    updateAgent: (token, id, body) => request(`/api/admin/agents/${id}`, { method: "PUT", body, token }),
    deleteAgent: (token, id) => request(`/api/admin/agents/${id}`, { method: "DELETE", token }),
    uploadAgentAvatar: (token, id, body) => request(`/api/admin/agents/${id}/avatar`, { method: "POST", body, token }),
    deleteAgentAvatar: (token, id) => request(`/api/admin/agents/${id}/avatar`, { method: "DELETE", token }),
    messages: (token) => request("/api/admin/messages", { token }),
    deleteMessage: (token, id) => request(`/api/admin/messages/${id}`, { method: "DELETE", token }),
    createNews: (token, body) => request("/api/admin/news", { method: "POST", body, token }),
    updateNews: (token, id, body) => request(`/api/admin/news/${id}`, { method: "PUT", body, token }),
    deleteNews: (token, id) => request(`/api/admin/news/${id}`, { method: "DELETE", token }),
    createDocument: (token, body) => request("/api/admin/documents", { method: "POST", body, token }),
    uploadDocument: (token, body) => request("/api/admin/documents/upload", { method: "POST", body, token }),
    updateDocument: (token, id, body) => request(`/api/admin/documents/${id}`, { method: "PUT", body, token }),
    deleteDocument: (token, id) => request(`/api/admin/documents/${id}`, { method: "DELETE", token }),
    createMedia: (token, body) => request("/api/admin/media", { method: "POST", body, token }),
    updateMedia: (token, id, body) => request(`/api/admin/media/${id}`, { method: "PUT", body, token }),
    deleteMedia: (token, id) => request(`/api/admin/media/${id}`, { method: "DELETE", token }),
  },
};

/** Charge des données et suit l'état chargement / erreur. */
export function useFetch(loader, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    loader()
      .then((data) => active && setState({ data, error: null, loading: false }))
      .catch((error) => active && setState({ data: null, error, loading: false }));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt]);

  return { ...state, retry: () => setAttempt((n) => n + 1) };
}

export function formatDate(iso) {
  return new Date(iso).toLocaleDateString("fr-FR", { dateStyle: "long" });
}
