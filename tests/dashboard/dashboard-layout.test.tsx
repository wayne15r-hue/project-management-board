import { beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  started: [] as string[],
  employment: Promise.resolve({
    data: { completed_at: "2026-12-01T00:00:00Z" },
    error: null,
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));
vi.mock("@/components/shared/sidebar", () => ({ Sidebar: () => null }));
vi.mock("@/components/shared/workspace-shell", () => ({
  WorkspaceShell: ({ children }: { children: unknown }) => children,
}));
vi.mock("@/components/ai/ai-command-bar", () => ({ AICommandBar: () => null }));
vi.mock("@/components/shared/auth-session-boundary", () => ({
  AuthSessionBoundary: ({ children }: { children: unknown }) => children,
}));
vi.mock("@/components/calls/call-provider", () => ({
  CallProvider: ({ children }: { children: unknown }) => children,
}));
vi.mock("@/components/email/mailbox-state", () => ({
  EmailMailboxProvider: ({ children }: { children: unknown }) => children,
}));
vi.mock("@/lib/personal-ai/server", () => ({ personalAIEnabled: () => false }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({
        data: { user: { id: "user-1", email: "owner@example.test" } },
      }),
    },
    from: (table: string) => {
      state.started.push(table);
      const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: () => state.employment,
        single: async () => ({
          data: { id: "user-1", full_name: "Owner", avatar_url: null, email: "owner@example.test" },
          error: null,
        }),
        order: async () => ({ data: [], error: null }),
      };
      return query;
    },
    rpc: async (name: string) => {
      state.started.push(`rpc:${name}`);
      return { data: name === "email_enabled" ? false : null, error: null };
    },
  }),
}));

import DashboardLayout from "@/app/(dashboard)/layout";

beforeEach(() => {
  state.started = [];
  state.employment = Promise.resolve({
    data: { completed_at: "2026-12-01T00:00:00Z" },
    error: null,
  });
});

it("starts all independent dashboard shell reads before employment resolves", async () => {
  let releaseEmployment!: (value: {
    data: { completed_at: string };
    error: null;
  }) => void;
  state.employment = new Promise((resolve) => {
    releaseEmployment = resolve;
  });

  const rendering = DashboardLayout({ children: null });
  await Promise.resolve();
  await Promise.resolve();

  try {
    expect(state.started).toEqual([
      "employee_records",
      "rpc:employee_admin_role",
      "profiles",
      "boards",
      "rpc:email_enabled",
    ]);
  } finally {
    releaseEmployment({
      data: { completed_at: "2026-12-01T00:00:00Z" },
      error: null,
    });
    await rendering;
  }
});
