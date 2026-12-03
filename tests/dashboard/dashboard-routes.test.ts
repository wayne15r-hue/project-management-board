import { beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: { id: "00000000-0000-4000-8000-000000000001" } as { id: string } | null,
  rpc: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    rpc: state.rpc,
  }),
}));

import { GET } from "@/app/api/dashboard/stats/route";

beforeEach(() => {
  state.user = { id: "00000000-0000-4000-8000-000000000001" };
  state.rpc.mockReset();
});

it("returns dashboard stats from one aggregate RPC", async () => {
  const stats = {
    totalBoards: 2,
    totalCards: 9,
    dueThisWeek: 3,
    overdue: 1,
    teamMembers: 4,
  };
  state.rpc.mockResolvedValue({ data: { stats, boards: {} }, error: null });

  const response = await GET();

  expect(response.status).toBe(200);
  await expect(response.json()).resolves.toEqual(stats);
  expect(state.rpc).toHaveBeenCalledTimes(1);
  expect(state.rpc).toHaveBeenCalledWith("dashboard_snapshot");
});
