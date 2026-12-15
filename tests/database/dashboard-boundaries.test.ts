import fs from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";
import { asUser, board, database, uid } from "./fixture";

const asOf = "2026-12-14T12:00:00.000Z";
let db: PGlite;

beforeAll(async () => {
  db = await database({
    policyOnly: true,
    beforeMigration: "20261203_dashboard_performance.sql",
  });
  const migration = fs
    .readFileSync("supabase/migrations/20261203_dashboard_performance.sql", "utf8")
    .replaceAll("statement_timestamp()", `'${asOf}'::timestamptz`);
  await db.exec(migration);
  await db.exec(`
    update public.cards
      set due_date = '${asOf}'::timestamptz
      where id = '30000000-0000-4000-8000-000000000001';

    insert into public.cards(id, board_id, column_id, title, position, due_date, created_by)
    values
      ('30000000-0000-4000-8000-000000000002', '${board}', '20000000-0000-4000-8000-000000000001', 'Seven day edge', 1, '${asOf}'::timestamptz + interval '7 days', '${uid(1)}'),
      ('30000000-0000-4000-8000-000000000003', '${board}', '20000000-0000-4000-8000-000000000001', 'Outside edge', 2, '${asOf}'::timestamptz + interval '7 days 1 millisecond', '${uid(1)}');
  `);
});

afterAll(async () => {
  await db?.close();
});

async function stats() {
  const result = await asUser(
    db,
    1,
    "select dashboard_snapshot()->'stats' stats",
  ) as { rows: Array<{ stats: unknown }> };
  return result.rows[0].stats as {
    totalCards: number;
    dueThisWeek: number;
    overdue: number;
  };
}

it("treats the exact due instant as current and includes exactly seven days", async () => {
  await expect(stats()).resolves.toMatchObject({
    totalCards: 3,
    dueThisWeek: 2,
    overdue: 0,
  });

  await db.exec(`
    update public.cards
      set due_date = '${asOf}'::timestamptz - interval '1 millisecond'
      where id = '30000000-0000-4000-8000-000000000001';
  `);

  await expect(stats()).resolves.toMatchObject({
    totalCards: 3,
    dueThisWeek: 1,
    overdue: 1,
  });
});
