import type { Profile } from "@/types";

export interface DashboardStatsData {
  totalBoards: number;
  totalCards: number;
  dueThisWeek: number;
  overdue: number;
  teamMembers: number;
}

export interface BoardStats {
  total: number;
  done: number;
  overdue: number;
}

export interface DashboardSnapshot {
  stats: DashboardStatsData;
  boards: Record<string, BoardStats>;
}

export interface DashboardActivityItem {
  id: string;
  action: string;
  changes: Record<string, unknown> | null;
  created_at: string;
  card_id: string;
  actor: Profile | null;
  card: { id: string; title: string; board_id: string } | null;
}
