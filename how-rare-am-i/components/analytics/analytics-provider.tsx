"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Minimal first-party page-view tracker.
 *
 * ~1 kB: no SDK, no cookies set by the client, no identifiers. The server
 * attaches the anonymous session id if one exists. Route → event mapping is
 * explicit so no unintended page names are collected.
 */
export function track(event: string, properties: Record<string, string | number | boolean> = {}) {
  if (typeof window === "undefined") return;
  const body = JSON.stringify({ event, properties });
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/analytics", new Blob([body], { type: "application/json" }));
      return;
    }
  } catch {
    /* fall through to fetch */
  }
  void fetch("/api/analytics", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => undefined);
}

function eventForPath(pathname: string): string | null {
  if (pathname === "/") return "landing_view";
  if (pathname === "/quiz") return "quiz_intro_view";
  if (pathname.startsWith("/results/")) return "result_view";
  if (pathname.startsWith("/challenge/")) return "challenge_visit";
  if (pathname === "/methodology") return "methodology_view";
  return null;
}

export function AnalyticsProvider() {
  const pathname = usePathname();
  const lastPath = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || lastPath.current === pathname) return;
    lastPath.current = pathname;
    const event = eventForPath(pathname);
    if (!event) return;
    // Give the document a moment so the beacon is not cancelled by navigation.
    const timer = window.setTimeout(() => track(event, { path: pathname }), 350);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  return null;
}
