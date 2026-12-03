import { afterAll, beforeAll, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, board, database, uid } from "./fixture";

type DashboardSnapshot = {
  stats: {
    totalBoards: number;
    totalCards: number;
    dueThisWeek: number;
    overdue: number;
    teamMembers: number;
  };
  boards: Record<string, { total: number; done: number; overdue: number }>;
};

let db: PGlite;

beforeAll(async () => {
  db = await database({ policyOnly: true });
  await db.exec(`
    insert into public.columns(id, board_id, name, position)
    values ('20000000-0000-4000-8000-000000000003', '${board}', 'Done', 1);

    update public.cards
      set column_id = '20000000-0000-4000-8000-000000000003',
          due_date = statement_timestamp() - interval '1 day'
      where id = '30000000-0000-4000-8000-000000000001';

    insert into public.cards(id, board_id, column_id, title, position, due_date, created_by)
    values
      ('30000000-0000-4000-8000-000000000002', '${board}', '20000000-0000-4000-8000-000000000001', 'Due soon', 1, statement_timestamp() + interval '1 day', '${uid(1)}'),
      ('30000000-0000-4000-8000-000000000003', '${board}', '20000000-0000-4000-8000-000000000001', 'Later', 2, statement_timestamp() + interval '8 days', '${uid(1)}');
  `);
});

afterAll(async () => {
  await db?.close();
});

async function snapshot(user: number) {
  const result = await asUser(db, user, "select dashboard_snapshot() snapshot");
  return (result.rows[0] as { snapshot: DashboardSnapshot }).snapshot;
}

it("aggregates only RLS-visible boards while preserving dashboard counting rules", async () => {
  const result = await snapshot(1);

  expect(result.stats).toEqual({
    totalBoards: 1,
    totalCards: 3,
    dueThisWeek: 1,
    overdue: 1,
    teamMembers: 2,
  });
  expect(result.boards).toEqual({
    [board]: { total: 3, done: 1, overdue: 1 },
  });
  expect(result.boards["10000000-0000-4000-8000-000000000002"]).toBeUndefined();
});

it("includes accessible empty boards with zeroed metrics", async () => {
  const result = await snapshot(2);

  expect(result.stats.totalBoards).toBe(2);
  expect(result.boards["10000000-0000-4000-8000-000000000002"]).toEqual({
    total: 0,
    done: 0,
    overdue: 0,
  });
});

it("returns an empty snapshot for a user with no boards and still counts that user", async () => {
  await expect(snapshot(3)).resolves.toEqual({
    stats: {
      totalBoards: 0,
      totalCards: 0,
      dueThisWeek: 0,
      overdue: 0,
      teamMembers: 1,
    },
    boards: {},
  });
});

it("allows the aggregate RPC only to authenticated callers", async () => {
  await db.exec("set role anon");
  try {
    await expect(db.query("select dashboard_snapshot()"))
      .rejects.toThrow(/permission denied/i);
  } finally {
    await db.exec("reset role");
  }
});
