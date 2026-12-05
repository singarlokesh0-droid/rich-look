"use client";

import Link from "next/link";
import { Download } from "lucide-react";
import { useEffect, useState } from "react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export function PwaClient() {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches ||
      ("standalone" in navigator && navigator.standalone === true);
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    setIsStandalone(standalone);
    setIsIos(ios);

    const onInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstallPrompt(null);
      setIsStandalone(true);
    };
    window.addEventListener("beforeinstallprompt", onInstallPrompt);
    window.addEventListener("appinstalled", onInstalled);

    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/service-worker.js", { scope: "/" })
        .catch(error => console.error("Could not register the shopping app service worker.", error));
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (isStandalone) return null;

  if (installPrompt) {
    return <button
      className="pwa-install-button"
      type="button"
      onClick={async () => {
        const prompt = installPrompt;
        setInstallPrompt(null);
        try {
          await prompt.prompt();
          await prompt.userChoice;
        } catch (error) {
          console.error("Could not start app installation.", error);
        }
      }}
    >
      <Download size={16} aria-hidden="true" /> Install app
    </button>;
  }

  if (isIos) {
    return <Link className="pwa-install-button" href="/install">
      <Download size={16} aria-hidden="true" /> Install app
    </Link>;
  }

  return null;
}
