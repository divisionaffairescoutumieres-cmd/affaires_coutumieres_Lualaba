import { useEffect, useState } from "react";

export default function InstallApp() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches
      || window.navigator.standalone === true;
    setInstalled(standalone);

    const onPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const userAgent = navigator.userAgent;
  const secureContext = window.isSecureContext;
  const isAppleMobile = /iPhone|iPad|iPod/.test(userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(userAgent);
  const manualInstall = !installPrompt && (isAppleMobile || isAndroid);

  async function install() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setInstallPrompt(null);
  }

  if (installed || dismissed || (!installPrompt && !manualInstall)) return null;

  return (
    <aside className="install-banner" aria-label="Installer l’application">
      <div className="install-banner-copy">
        <strong>Emportez la Division avec vous</strong>
        <span>
          {installPrompt ? "Installez l’application sur votre appareil pour la retrouver facilement."
            : !secureContext ? "Cette adresse HTTP ne permet pas l’installation PWA. Ouvrez le site avec son adresse HTTPS."
            : isAppleMobile ? "Touchez Partager, puis « Sur l’écran d’accueil »."
              : "Ouvrez le menu du navigateur, puis choisissez « Installer l’application »."}
        </span>
      </div>
      {installPrompt && <button type="button" className="install-action" onClick={install}>Installer</button>}
      <button type="button" className="install-dismiss" aria-label="Masquer ce message" onClick={() => setDismissed(true)}>×</button>
    </aside>
  );
}
