"use client";

/** Cloudflare Turnstile widget with Iran-friendly loading:
 *  1. api.js is served SAME-ORIGIN (/turnstile/v0/api.js — no foreign dependency)
 *  2. falls back to challenges.cloudflare.com if same-origin fails
 *  3. calls onReady() once rendered so forms can gate submission
 *  4. marks "unavailable" when the challenge iframe can't complete (server fails open) */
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

const LOCAL_SRC = "/turnstile/v0/api.js?render=explicit";
const REMOTE_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loadPromise: Promise<void> | null = null;

function siteNonce(): string | undefined {
  return document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce ?? undefined;
}

function loadTurnstile(): Promise<void> {
  if (typeof window !== "undefined" && window.turnstile) return Promise.resolve();
  if (loadPromise) return loadPromise;
  loadPromise = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("load-timeout")), 10000);
    const attempt = (src: string, fallback?: () => void) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.defer = true;
      const n = siteNonce();
      if (n) s.nonce = n;
      s.onload = () => {
        clearTimeout(timer);
        if (window.turnstile) resolve();
        else if (fallback) fallback();
        else reject(new Error("no-turnstile"));
      };
      s.onerror = () => {
        clearTimeout(timer);
        if (fallback) fallback();
        else reject(new Error("load-failed"));
      };
      document.head.appendChild(s);
    };
    attempt(LOCAL_SRC, () => attempt(REMOTE_SRC));
  });
  return loadPromise;
}

export function TurnstileWidget({
  siteKey,
  onToken,
  onReady,
  resetSignal = 0,
}: {
  siteKey: string;
  onToken: (token: string) => void;
  onReady?: () => void;
  resetSignal?: number;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const tokenCb = useRef(onToken);
  tokenCb.current = onToken;
  const readyCb = useRef(onReady);
  readyCb.current = onReady;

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
          "error-callback": () => { tokenCb.current("unavailable"); setState("failed"); },
        });
        setState("ready");
        readyCb.current?.();
      })
      .catch(() => {
        setState("failed");
        tokenCb.current("unavailable"); // server fails open in the same outage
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
  if (state === "loading") {
    return <p className="text-[11px] text-muted" aria-live="polite">در حال آماده‌سازی تأیید انسانی…</p>;
  }
  if (state === "failed") {
    return (
      <div>
        <input type="hidden" name="cf-turnstile-response" value="unavailable" />
        <p className="text-[11px] text-warning">تأیید انسانی در دسترس نیست — می‌توانید ادامه دهید.</p>
      </div>
    );
  }
  return <div ref={holder} className="my-1" />;
}
