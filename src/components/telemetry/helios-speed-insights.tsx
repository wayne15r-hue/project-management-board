"use client";

import { SpeedInsights } from "@vercel/speed-insights/next";
import type { BeforeSendMiddleware } from "@vercel/speed-insights";

const dynamicWorkspaceRoutes: Array<[RegExp, string]> = [
  [/^\/dashboard\/board\/[^/]+\/?$/, "/dashboard/board/[boardId]"],
  [/^\/dashboard\/leave-desk\/[^/]+\/?$/, "/dashboard/leave-desk/[id]"],
  [/^\/dashboard\/service-desk\/[^/]+\/?$/, "/dashboard/service-desk/[ticketId]"],
  [/^\/dashboard\/teams\/[^/]+\/?$/, "/dashboard/teams/[teamId]"],
  [/^\/invite\/[^/]+\/?$/, "/invite/[token]"],
];

function safePath(value: string): string | null {
  try {
    const pathname = new URL(value, "https://telemetry.invalid").pathname;
    return (
      dynamicWorkspaceRoutes.find(([pattern]) => pattern.test(pathname))?.[1] ??
      pathname
    );
  } catch {
    return null;
  }
}

export const redactSpeedInsightEvent: BeforeSendMiddleware = (event) => {
  const url = safePath(event.route || event.url);
  return url ? { ...event, url } : null;
};

export function HeliosSpeedInsights() {
  return <SpeedInsights beforeSend={redactSpeedInsightEvent} />;
}
