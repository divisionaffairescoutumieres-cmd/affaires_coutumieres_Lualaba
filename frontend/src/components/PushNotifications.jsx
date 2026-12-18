import { useEffect, useState } from "react";
import { api } from "../api.js";

function decodeVapidKey(value) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const decoded = atob(value.replace(/-/g, "+").replace(/_/g, "/") + padding);
  return Uint8Array.from(decoded, (character) => character.charCodeAt(0));
}

export default function PushNotifications() {
  const [config, setConfig] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return undefined;

    api.pushConfig()
      .then(async (settings) => {
        if (!active) return;
        setConfig(settings);
        if (!settings.enabled) return;
        const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        const existing = await registration.pushManager.getSubscription();
        if (!active) return;
        setSubscription(existing);
        if (existing && Notification.permission === "granted") {
          await api.savePushSubscription(existing.toJSON());
        }
      })
      .catch(() => {
        if (active) setError("Impossible de vérifier les notifications pour le moment.");
      });

    return () => { active = false; };
  }, []);

  async function enable() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setMessage("Autorisez les notifications dans les paramètres du navigateur pour les recevoir.");
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      const next = subscription || await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeVapidKey(config.public_key),
      });
      await api.savePushSubscription(next.toJSON());
      setSubscription(next);
      setMessage("Les notifications de nouvelles publications sont activées sur cet appareil.");
    } catch (requestError) {
      setError(requestError.message || "L’activation des notifications a échoué.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api.removePushSubscription({ endpoint: subscription.endpoint });
      await subscription.unsubscribe();
      setSubscription(null);
      setMessage("Les notifications sont désactivées sur cet appareil.");
    } catch (requestError) {
      setError(requestError.message || "La désactivation des notifications a échoué.");
    } finally {
      setBusy(false);
    }
  }

  if (!("Notification" in window) || !config?.enabled || (!subscription && Notification.permission === "denied")) return null;

  return (
    <aside className="push-notifications" aria-label="Notifications des nouvelles publications">
      <div className="push-notifications-copy">
        <strong>Suivez les nouvelles de la Division</strong>
        <span>Recevez une alerte sur cet appareil lorsqu’une actualité, un document ou un média est publié.</span>
        {message && <span className="push-notifications-status" role="status">{message}</span>}
        {error && <span className="push-notifications-error" role="alert">{error}</span>}
      </div>
      {subscription
        ? <button type="button" className="push-notifications-button is-muted" onClick={disable} disabled={busy}>{busy ? "Patientez…" : "Désactiver"}</button>
        : <button type="button" className="push-notifications-button" onClick={enable} disabled={busy}>{busy ? "Patientez…" : "Activer les alertes"}</button>}
    </aside>
  );
}
