"use client";

import { SpeedInsights } from "@vercel/speed-insights/next";
import type { BeforeSendMiddleware } from "@vercel/speed-insights";

const DASHBOARD_ROUTE = "/dashboard";

function allowedDashboardRoute(value: string): string | null {
  try {
    const rawPath = new URL(value, "https://telemetry.invalid").pathname;
    const pathname = rawPath.length > 1 ? rawPath.replace(/\/$/, "") : rawPath;
    return pathname === DASHBOARD_ROUTE ? pathname : null;
  } catch {
    return null;
  }
}

function allowedRawDashboardRoute(value: string): string | null {
  return value === DASHBOARD_ROUTE || value === `${DASHBOARD_ROUTE}/`
    ? DASHBOARD_ROUTE
    : null;
}

export const redactSpeedInsightEvent: BeforeSendMiddleware = (event) => {
  const url = allowedDashboardRoute(event.url);
  const route = event.route ? allowedRawDashboardRoute(event.route) : url;
  return url && route === url
    ? { ...event, url, ...(event.route ? { route } : {}) }
    : null;
};

export function HeliosSpeedInsights() {
  return <SpeedInsights beforeSend={redactSpeedInsightEvent} />;
}
