"use client";

/**
 * 3-state theme control: خودکار (follows the visitor's device, live) → روشن → تیره.
 * "خودکار" is the default: the site follows prefers-color-scheme and switches
 * live when the device theme changes. Explicit choices are saved to localStorage.
 */
import { useEffect, useState } from "react";

type Mode = "auto" | "light" | "dark";

const ICONS: Record<Mode, string> = {
  auto: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M12 3.5a8.5 8.5 0 0 1 0 17" fill="currentColor" stroke="none" opacity=".45"/>',
  light: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8"/>',
  dark: '<path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z"/>',
};

const LABELS: Record<Mode, string> = {
  auto: "تم خودکار (مطابق دستگاه شما)",
  light: "حالت روشن",
  dark: "حالت تیره",
};

function storedMode(): Mode {
  try {
    const v = localStorage.getItem("mc-theme");
    if (v === "light" || v === "dark") return v;
  } catch { /* private mode */ }
  return "auto";
}

function effective(mode: Mode): "dark" | "light" {
  if (mode !== "auto") return mode;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function ThemeToggle() {
  const [mode, setMode] = useState<Mode>("auto");

  // Sync with what the head script applied + follow device changes while auto.
  useEffect(() => {
    setMode(storedMode());
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystem = () => {
      if (storedMode() === "auto") document.documentElement.dataset.theme = mq.matches ? "dark" : "light";
    };
    mq.addEventListener("change", onSystem);
    return () => mq.removeEventListener("change", onSystem);
  }, []);

  const cycle = () => {
    const root = document.documentElement;
    const order: Mode[] = ["auto", "light", "dark"];
    const next = order[(order.indexOf(storedMode()) + 1) % order.length];
    root.classList.add("theme-switching");
    root.dataset.theme = effective(next);
    try {
      if (next === "auto") localStorage.removeItem("mc-theme");
      else localStorage.setItem("mc-theme", next);
    } catch { /* private mode */ }
    setTimeout(() => root.classList.remove("theme-switching"), 260);
    setMode(next);
  };

  return (
    <button onClick={cycle} aria-label={LABELS[mode]} title={LABELS[mode]}
      className="relative grid h-9 w-9 place-items-center rounded-full text-foreground/80 transition-colors hover:bg-background hover:text-primary">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden
        dangerouslySetInnerHTML={{ __html: ICONS[mode] }} />
    </button>
  );
}
