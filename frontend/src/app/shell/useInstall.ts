import { useEffect, useState } from "react";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type InstallGuide = "safari" | "chrome" | "other" | "browser";

function detect() {
  const agent = navigator.userAgent;
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const ios = /iPhone|iPod/.test(agent);
  const phone = ios || (agent.includes("Android") && agent.includes("Mobile"));
  const guide: InstallGuide = !ios
    ? "browser"
    : agent.includes("CriOS")
      ? "chrome"
      : /FxiOS|EdgiOS/.test(agent)
        ? "other"
        : "safari";
  return { available: phone && !standalone, guide, ios };
}

// Only phones offer installing. Android Chrome installs from its own prompt; iPhone browsers only from the share
// menu, so they get written steps. Chrome's automatic install banner is held back: the menu item is the way in.
export function useInstall() {
  const [{ available, guide, ios }] = useState(detect);
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const hold = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPromptEvent);
    };
    const done = () => {
      setInstalled(true);
      setPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", hold);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", hold);
      window.removeEventListener("appinstalled", done);
    };
  }, []);

  // Returns true when the browser's own install prompt took over, false when the written guide should open.
  const install = async (): Promise<boolean> => {
    if (!prompt) return false;
    await prompt.prompt();
    const choice = await prompt.userChoice.catch(() => null);
    if (choice?.outcome === "accepted") setPrompt(null);
    return true;
  };

  return { available: available && !installed, guide, ios, install };
}
