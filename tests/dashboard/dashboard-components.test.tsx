// @vitest-environment jsdom
import type React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { DashboardStats } from "@/components/dashboard/dashboard-stats";
import { RecentActivity } from "@/components/dashboard/recent-activity";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("renders supplied dashboard totals without a browser request", () => {
  const fetcher = vi.fn(async () =>
    new Response(JSON.stringify({
      totalBoards: 0,
      totalCards: 0,
      dueThisWeek: 0,
      overdue: 0,
      teamMembers: 0,
    }))
  );
  vi.stubGlobal("fetch", fetcher);
  const Component = DashboardStats as unknown as React.ComponentType<{
    stats: {
      totalBoards: number;
      totalCards: number;
      dueThisWeek: number;
      overdue: number;
      teamMembers: number;
    };
  }>;

  render(
    <Component
      stats={{
        totalBoards: 4,
        totalCards: 12,
        dueThisWeek: 3,
        overdue: 2,
        teamMembers: 5,
      }}
    />
  );

  expect(screen.getByText("12")).toBeTruthy();
  expect(screen.getByText("2 overdue")).toBeTruthy();
  expect(fetcher).not.toHaveBeenCalled();
});

it("renders supplied recent activity without a browser request", () => {
  const fetcher = vi.fn(async () =>
    new Response(JSON.stringify({ items: [] }))
  );
  vi.stubGlobal("fetch", fetcher);
  const Component = RecentActivity as unknown as React.ComponentType<{
    items: Array<Record<string, unknown>>;
  }>;

  render(
    <Component
      items={[
        {
          id: "activity-1",
          action: "commented",
          changes: { text: "Ready" },
          created_at: "2026-12-03T08:00:00Z",
          card_id: "card-1",
          actor: {
            id: "user-1",
            full_name: "Asha Rao",
            avatar_url: null,
            email: "asha@example.test",
            created_at: "2026-12-01T00:00:00Z",
            updated_at: "2026-12-01T00:00:00Z",
          },
          card: { id: "card-1", title: "Launch", board_id: "board-1" },
        },
      ]}
    />
  );

  expect(screen.getByText('Asha Rao commented on "Launch"')).toBeTruthy();
  expect(fetcher).not.toHaveBeenCalled();
});
