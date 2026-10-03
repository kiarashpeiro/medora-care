"use client";

/** Cloudflare Turnstile widget (explicit render) with graceful degradation:
 *  if the challenge script can't load (common on some Iran routes), it marks
 *  itself "unavailable" after 8s so the server can fail open. Renders only
 *  when a siteKey is provided; otherwise nothing. */
import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string;
      remove: (id: string) => void;
      reset: (id?: string) => void;
    };
  }
}

const SCRIPT_ID = "cf-turnstile-script";
let loadPromise: Promise<void> | null = null;

function loadTurnstile(timeoutMs = 8000): Promise<void> {
  if (typeof window !== "undefined" && window.turnstile) return Promise.resolve();
  if (loadPromise) return loadPromise;
  loadPromise = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("load-timeout")), timeoutMs);
    const s = document.createElement("script");
    s.id = SCRIPT_ID;
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.defer = true;
    s.onload = () => { clearTimeout(timer); resolve(); };
    s.onerror = () => { clearTimeout(timer); loadPromise = null; reject(new Error("load-failed")); };
    document.head.appendChild(s);
  });
  return loadPromise;
}

export function TurnstileWidget({
  siteKey,
  onToken,
  resetSignal = 0,
}: {
  siteKey: string;
  onToken: (token: string) => void;
  resetSignal?: number;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const tokenCb = useRef(onToken);
  tokenCb.current = onToken;

  useEffect(() => {
    if (!siteKey) return;
    let widgetId: string | undefined;
    let cancelled = false;
    loadTurnstile()
      .then(() => {
        if (cancelled || !holder.current || !window.turnstile) return;
        widgetId = window.turnstile.render(holder.current, {
          sitekey: siteKey,
          theme: document.documentElement.dataset.theme === "dark" ? "dark" : "auto",
          callback: (t: string) => tokenCb.current(t),
          "expired-callback": () => tokenCb.current(""),
          "error-callback": () => { tokenCb.current("unavailable"); setFailed(true); },
        });
      })
      .catch(() => {
        setFailed(true);
        tokenCb.current("unavailable"); // server fails open when CF is unreachable
      });
    return () => {
      cancelled = true;
      if (widgetId && window.turnstile) {
        try { window.turnstile.remove(widgetId); } catch { /* noop */ }
      }
    };
  }, [siteKey]);

  // Fresh token after every submit attempt (tokens are single-use).
  useEffect(() => {
    if (resetSignal > 0 && window.turnstile) {
      try { window.turnstile.reset(); } catch { /* noop */ }
    }
  }, [resetSignal]);

  if (!siteKey) return null;
  return (
    <div>
      {/* "unavailable" tells the server the widget couldn't load here (graceful fail-open). */}
      <input type="hidden" name="cf-turnstile-response" value={failed ? "unavailable" : undefined} />
      {failed && <p className="text-[11px] text-warning">تأیید انسانی در دسترس نیست — می‌توانید ادامه دهید.</p>}
      <div ref={holder} className="my-1" />
    </div>
  );
}
